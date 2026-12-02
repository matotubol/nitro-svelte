import type { ExtractedImage } from '@nitrodevco/nitro-api';
import type { Container } from 'pixi.js';
import { Matrix, Sprite, Texture } from 'pixi.js';

import type {
    AvatarRasterHost,
    AvatarTextureHandle,
} from '../../avatar/host/AvatarRasterHost';
import {
    GetAvatarRasterHost,
    SetAvatarRasterHost,
} from '../../avatar/host/GetAvatarRasterHost';
import { isAtlasSlotTexture } from '../../utils/AtlasSlotBrand';
import { peekHitmask, scheduleIdleTask, warmHitmask } from '../gpu/AlphaHitmapCache';

// give up composing (deps never ready) after this many idle retries; rect fallback stands
const MAX_COMPOSE_ATTEMPTS = 60;

// one leaf sprite of a composed avatar render, in target-texture space; b=c=0 always
// (composition uses offsets/flips/scales only) — a rotated leaf degrades to its rect
type PartPlacement = {
    texture: Texture;
    a: number;
    d: number;
    tx: number;
    ty: number;
    // target-space AABB: the pending fallback and the compose iteration window
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    rectOnly: boolean;
};

type PixelBounds = Readonly<{ x: number; y: number; width: number; height: number }>;

type PoseMaskState = {
    partBounds?: PixelBounds;
    width: number;
    height: number;
    parts: PartPlacement[];
    // composed alpha per target pixel, built off the event path; null while pending
    mask: Uint8Array | null;
    scheduled: boolean;
    attempts: number;
};

// per-part alpha sampler bound at compose time
type PartGrid = {
    sample: (u: number, v: number) => number;
};

// recursive placement walk mirroring exactly what the GPU rasterizes: every leaf sprite's
// accumulated transform relative to the render target. The root's own transform applies
// (the h_50 resample path relies on that in the real render too).
const collectParts = (
    node: Container,
    parent: Matrix,
    parts: PartPlacement[],
): void => {
    node.updateLocalTransform();

    const m = parent.clone().append(node.localTransform);

    if (node instanceof Sprite) {
        const texture = node.texture;
        // ink/glow layers never join the hit shape; body composition is 'normal' blended
        const inked = node.blendMode === 'add' || node.blendMode === 'screen';

        if (texture && texture.source && texture !== Texture.EMPTY && !inked) {
            const w = texture.width;
            const h = texture.height;

            if (w > 0 && h > 0) {
                const rectOnly =
                    Math.abs(m.b) >= 1e-3 || Math.abs(m.c) >= 1e-3 || !m.a || !m.d;

                let x0: number, y0: number, x1: number, y1: number;

                if (rectOnly) {
                    // conservative: bounding box of the four transformed corners
                    const xs = [
                        m.tx,
                        m.tx + m.a * w,
                        m.tx + m.c * h,
                        m.tx + m.a * w + m.c * h,
                    ];
                    const ys = [
                        m.ty,
                        m.ty + m.b * w,
                        m.ty + m.d * h,
                        m.ty + m.b * w + m.d * h,
                    ];

                    x0 = Math.min(...xs);
                    x1 = Math.max(...xs);
                    y0 = Math.min(...ys);
                    y1 = Math.max(...ys);
                } else {
                    x0 = Math.min(m.tx, m.tx + m.a * w);
                    x1 = Math.max(m.tx, m.tx + m.a * w);
                    y0 = Math.min(m.ty, m.ty + m.d * h);
                    y1 = Math.max(m.ty, m.ty + m.d * h);
                }

                parts.push({
                    texture,
                    a: m.a,
                    d: m.d,
                    tx: m.tx,
                    ty: m.ty,
                    x0,
                    y0,
                    x1,
                    y1,
                    rectOnly,
                });
            }
        }
    }

    for (const child of node.children) collectParts(child, m, parts);
};

// CPU-composed avatar pose masks, keyed by the composed target TEXTURE — never by its
// source. Under AtlasArena a composed frame is a sub-rect of a 2048x2048 page shared with
// ~300 other live avatar frames, so all of them answer to one TextureSource: source
// keying would hand one avatar's pose mask to every other avatar on its page. Texture
// identity is exact on both backends (an arena RenderTexture is its own Texture; a slot
// is a distinct Texture per lease). capture() taps every avatar host render (= every
// pose-key content change, the imaging cache's own invalidation), snapshots part
// placements synchronously, and composes the alpha grid from the parts' CPU asset masks
// at idle — zero GPU readback anywhere. While composition is pending, test() answers from
// the part-rect union: tighter than the AABB, never looser.
export class AvatarHitmaskRegistry {
    private _states = new WeakMap<Texture, PoseMaskState>();
    private readonly _inkBounds = new WeakMap<Uint8Array, PixelBounds | null>();
    // Composed masks memoized per target by part layout: blink/talk loops re-capture
    // identical layouts, so a hit installs the mask with no pending window at all.
    //
    // What Texture keying costs, stated because the comment above used to read as if it
    // covered everything: the memo is now per LEASE, not per pooled source. AtlasArena
    // mints a fresh slot Texture on every lease, so a re-leased cell starts empty and
    // pays a full idle compose — the cross-lease share pooled arena RenderTextures used
    // to give is gone. The path the memo was actually built for is unaffected, and it is
    // the dominant one: AvatarImage repaints its EXISTING lease in place whenever it is
    // alive and the right size (AvatarImage.getImage), so blink/talk never re-leases.
    // Fresh leases happen on figure/size change and on the cached-frame path.
    private _memos = new WeakMap<Texture, Map<string, Uint8Array>>();
    // captured targets are repainted in place; the generation keys memo entries that
    // chain through them (asset masks are immutable, so texture uid suffices there)
    private _generations = new WeakMap<Texture, number>();

    // Leak rule 4 — bound at the declaration. Up to 4 masks per LIVE target Texture, and
    // the population is now per lease rather than per pooled source: at step-7 scale
    // (~1064 live 90x130 frames) that is 1064 x 4 x (90*130) B ≈ 50 MB of JS-heap masks
    // worst case, against ~118 live sources today. The WeakMap key is the target, so a
    // released slot's memos die with it.
    private static MEMO_LIMIT = 4;

    // host render tap: replaces any previous capture for this target (in-place repaints,
    // arena reuse and atlas cell reuse all land here, so a stale mask cannot survive a
    // content change — that self-heal is what makes per-lease Texture keying safe)
    public capture(container: Container, target: Texture): void {
        if (!target.source) return;

        const parts: PartPlacement[] = [];

        collectParts(container, Matrix.IDENTITY, parts);

        this._generations.set(target, (this._generations.get(target) ?? 0) + 1);

        const state: PoseMaskState = {
            width: target.width,
            height: target.height,
            parts,
            mask: this.memoLookup(
                target,
                this.layoutKey(target.width, target.height, parts),
            ),
            scheduled: false,
            attempts: 0,
        };

        this._states.set(target, state);

        // part atlases are shared across every avatar: warm once, compose cheap forever
        for (const part of parts) warmHitmask(part.texture);

        // eager: the first hit test after a repaint must not pay the rect fallback
        this.scheduleCompose(target, state);
    }

    /** Visible body pixels within the pose texture. A retained frame includes transparent
     * canvas padding; the sprite's full texture rectangle is unsuitable for a name tag. */
    public bounds(texture: Texture): PixelBounds | undefined {
        const state = this._states.get(texture);
        if (!state || !texture.source) return undefined;
        const { mask, width, height } = state;
        if (!mask && state.partBounds) return state.partBounds;
        if (mask) {
            const cached = this._inkBounds.get(mask);
            if (cached !== undefined) return cached ?? undefined;
        }
        let left = width,
            top = height,
            right = 0,
            bottom = 0;
        if (mask) {
            // Compute once per distinct pose mask, only for a queried avatar. Memoized
            // animation frames share this result with the picker's existing mask cache.
            for (let y = 0; y < height; y++) {
                const row = y * width;
                for (let x = 0; x < width; x++) {
                    if (!mask[row + x]) continue;
                    left = Math.min(left, x);
                    right = Math.max(right, x + 1);
                    top = Math.min(top, y);
                    bottom = y + 1;
                }
            }
        } else {
            for (const part of state.parts) {
                left = Math.min(left, Math.max(0, Math.floor(part.x0)));
                top = Math.min(top, Math.max(0, Math.floor(part.y0)));
                right = Math.max(right, Math.min(width, Math.ceil(part.x1)));
                bottom = Math.max(bottom, Math.min(height, Math.ceil(part.y1)));
            }
        }
        const bounds =
            right > left && bottom > top
                ? { x: left, y: top, width: right - left, height: bottom - top }
                : undefined;
        if (mask) this._inkBounds.set(mask, bounds ?? null);
        else state.partBounds = bounds;
        return bounds;
    }

    public has(texture: Texture | null | undefined): boolean {
        return !!texture && this._states.has(texture);
    }

    // undefined = not an avatar-composed texture (caller falls back to the generic path);
    // boolean = decided. localX/Y are the Picker's texture-local integer coords.
    public test(
        texture: Texture,
        localX: number,
        localY: number,
        tolerance: number,
    ): boolean | undefined {
        if (!texture.source) return undefined;

        const state = this._states.get(texture);

        if (!state) return undefined;

        if (state.mask) {
            const dx = localX | 0;
            const dy = localY | 0;

            if (dx < 0 || dy < 0 || dx >= state.width || dy >= state.height)
                return false;

            return state.mask[dx + dy * state.width] >= tolerance;
        }

        this.scheduleCompose(texture, state);

        for (const part of state.parts) {
            if (
                localX >= part.x0 &&
                localX < part.x1 &&
                localY >= part.y0 &&
                localY < part.y1
            )
                return true;
        }

        return false;
    }

    private scheduleCompose(target: Texture, state: PoseMaskState): void {
        if (state.scheduled || state.mask) return;

        state.scheduled = true;

        scheduleIdleTask(() => {
            state.scheduled = false;

            // superseded by a newer capture while queued
            if (this._states.get(target) !== state) return;

            this.compose(target, state);
        });
    }

    private compose(target: Texture, state: PoseMaskState): void {
        const grids: PartGrid[] = [];

        for (const part of state.parts) {
            const grid = this.bindPart(part);

            // a dependency mask is still building: retry at idle, rect fallback stands
            if (!grid) {
                if (++state.attempts < MAX_COMPOSE_ATTEMPTS)
                    this.scheduleCompose(target, state);

                return;
            }

            grids.push(grid);
        }

        const width = state.width;
        const height = state.height;
        const mask = new Uint8Array(width * height);

        for (let i = 0; i < state.parts.length; i++) {
            const part = state.parts[i];
            const grid = grids[i];
            const startX = Math.max(0, Math.floor(part.x0));
            const endX = Math.min(width, Math.ceil(part.x1));
            const startY = Math.max(0, Math.floor(part.y0));
            const endY = Math.min(height, Math.ceil(part.y1));

            for (let y = startY; y < endY; y++) {
                const row = y * width;

                for (let x = startX; x < endX; x++) {
                    // inverse-map the target pixel center to a continuous local texel coord
                    const alpha = part.rectOnly
                        ? 255
                        : grid.sample(
                              (x + 0.5 - part.tx) / part.a,
                              (y + 0.5 - part.ty) / part.d,
                          );

                    if (alpha > mask[x + row]) mask[x + row] = alpha;
                }
            }
        }

        state.mask = mask;

        // key recomputed NOW: a chained dep recaptured while queued must not poison the memo
        this.memoStore(target, this.layoutKey(width, height, state.parts), mask);
    }

    // per-part everything compose consumes: sampler identity (uid + chained generation),
    // transform, and the AABB (rectOnly composes the AABB, which b/c shaped)
    private layoutKey(width: number, height: number, parts: PartPlacement[]): string {
        let key = `${width}x${height}`;

        for (const part of parts) {
            const gen = this._generations.get(part.texture);

            key += `|${part.texture.uid}:${part.a}:${part.d}:${part.tx}:${part.ty}:${part.x0}:${part.y0}:${part.x1}:${part.y1}:${part.rectOnly ? 1 : 0}${gen === undefined ? '' : `:g${gen}`}`;
        }

        return key;
    }

    private memoLookup(target: Texture, key: string): Uint8Array | null {
        const memo = this._memos.get(target);
        const mask = memo?.get(key);

        if (!memo || !mask) return null;

        // LRU bump; masks are never mutated after compose, sharing across states is safe
        memo.delete(key);
        memo.set(key, mask);

        return mask;
    }

    private memoStore(target: Texture, key: string, mask: Uint8Array): void {
        let memo = this._memos.get(target);

        if (!memo) {
            memo = new Map();
            this._memos.set(target, memo);
        }

        memo.delete(key);
        memo.set(key, mask);

        while (memo.size > AvatarHitmaskRegistry.MEMO_LIMIT) {
            const oldest = memo.keys().next().value;

            if (oldest === undefined) break;

            memo.delete(oldest);
        }
    }

    // sampler over a part's alpha data: chained pose masks (h_50 resampled body parts
    // render through the host too) or the shared per-asset CPU masks
    private bindPart(part: PartPlacement): PartGrid | null {
        if (part.rectOnly) return { sample: () => 255 };

        const texture = part.texture;
        const source = texture.source;
        // chained by TEXTURE identity: the h_50 resample renders a body part into its own
        // host lease and then sprites that exact Texture, so the lookup is exact
        const chained = this._states.get(texture);

        if (chained) {
            const mask = chained.mask;

            if (!mask) {
                // nothing else demands a part target's compose; without this the outer
                // retry loop exhausts its attempts and rects stand forever (h_50 chains)
                this.scheduleCompose(texture, chained);

                return null;
            }

            const width = chained.width;
            const height = chained.height;

            return {
                sample: (u, v) => {
                    const px = Math.floor(u);
                    const py = Math.floor(v);

                    return px < 0 || py < 0 || px >= width || py >= height
                        ? 0
                        : mask[px + py * width];
                },
            };
        }

        // An atlas slot with no chained state of its own: everything below is
        // SOURCE-keyed, and a slot's source is the shared page. `warmHitmask` would
        // install a page-keyed entry (AlphaHitmapCache refuses it, but the intent must
        // be stated here too) and `peekHitmask(source)` would hand this part one
        // avatar's mask for every frame on the page. Degrade this part to its rect,
        // exactly as `rectOnly` does — never source-key a slot. Unreachable by routing:
        // the capture tap fires only for `leaseFrame` targets, and the one tree that
        // sprites a composed frame as a part (`AvatarImageView`) leases its target with
        // `leaseScratch`, so it is never captured and its parts never reach here. Kept
        // as a barrier — one WeakSet lookup against a failure severe enough to warrant
        // an unreachable guard (source-keying a slot hands one avatar's mask to every
        // frame on its 2048² page).
        if (isAtlasSlotTexture(texture)) return { sample: () => 255 };

        warmHitmask(texture);

        const peeked = peekHitmask(source);

        if (!peeked) return null;

        const { mask, width, height } = peeked;
        const res = source.resolution;
        const frame = texture.frame;
        const trimX = texture.trim?.x ?? 0;
        const trimY = texture.trim?.y ?? 0;

        return {
            sample: (u, v) => {
                // trim shift into frame space; outside the trimmed region is transparent
                const fx = u - trimX;
                const fy = v - trimY;

                if (fx < 0 || fy < 0 || fx >= frame.width || fy >= frame.height)
                    return 0;

                const px = Math.floor((frame.x + fx) * res);
                const py = Math.floor((frame.y + fy) * res);

                return px < 0 || py < 0 || px >= width || py >= height
                    ? 0
                    : mask[px + py * width];
            },
        };
    }
}

let registry: AvatarHitmaskRegistry | null = null;

export const GetAvatarHitmasks = (): AvatarHitmaskRegistry =>
    (registry ??= new AvatarHitmaskRegistry());

const CAPTURED = Symbol('avatarHitCapture');

type Markable = AvatarRasterHost & { [CAPTURED]?: boolean };

// pure delegation plus the capture tap on render; behavior of the wrapped host is unchanged
class CapturingAvatarRasterHost implements AvatarRasterHost {
    private _inner: AvatarRasterHost;
    private _registry: AvatarHitmaskRegistry;
    // Targets this host handed out as COMPOSED FRAMES. Only those are ever displayed
    // and hit-tested, so only those are worth a pose mask. Without this the tap fires
    // for the h_50 resample, the AvatarImageView face/imager render, the part-view
    // render and the extract wrapper — four renders per composed avatar whose targets
    // nobody picks, each one walking the tree, bumping a generation, allocating a
    // PoseMaskState, warming every part texture and scheduling an idle compose.
    private _frames = new WeakSet<Texture>();

    constructor(inner: AvatarRasterHost, target: AvatarHitmaskRegistry) {
        this._inner = inner;
        this._registry = target;
    }

    public leaseFrame(width: number, height: number): AvatarTextureHandle {
        const handle = this._inner.leaseFrame(width, height);

        if (handle.texture) this._frames.add(handle.texture);

        return handle;
    }

    public leaseScratch(width: number, height: number): AvatarTextureHandle {
        return this._inner.leaseScratch(width, height);
    }

    public render(container: Container, target: Texture): void {
        if (this._frames.has(target)) this._registry.capture(container, target);

        this._inner.render(container, target);
    }

    public reclaimTree(tree: Container): void {
        this._inner.reclaimTree(tree);
    }

    public extract(
        source: Container | Texture,
        reductionScale?: number,
    ): Promise<ExtractedImage> {
        return this._inner.extract(source, reductionScale);
    }

    public now(): number {
        return this._inner.now();
    }
}

// idempotent install around whatever host is active; called from Picker.attach so it runs
// after NitroStage's host wiring and never in headless (imager) contexts
export const ensureAvatarHitCapture = (
    target: AvatarHitmaskRegistry = GetAvatarHitmasks(),
): void => {
    const current = GetAvatarRasterHost() as Markable;

    if (current[CAPTURED]) return;

    const wrapped = new CapturingAvatarRasterHost(current, target) as Markable;

    wrapped[CAPTURED] = true;

    SetAvatarRasterHost(wrapped);
};
