import type { Container, ImageLike, RenderTexture, TextureSource } from 'pixi.js';
import { Matrix, Sprite, Texture } from 'pixi.js';

import type { AvatarRasterHost, AvatarTextureHandle } from '../../avatar/host/AvatarRasterHost';
import { GetAvatarRasterHost, SetAvatarRasterHost } from '../../avatar/host/GetAvatarRasterHost';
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

type PoseMaskState = {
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
const collectParts = (node: Container, parent: Matrix, parts: PartPlacement[]): void => {
    node.updateLocalTransform();

    const m = parent.clone().append(node.localTransform);

    if (node instanceof Sprite) {
        const texture = node.texture;
        // ink/glow layers never join the hit shape; body composition is 'normal' blended
        const inked = (node.blendMode === 'add') || (node.blendMode === 'screen');

        if (texture && texture.source && (texture !== Texture.EMPTY) && !inked) {
            const w = texture.width;
            const h = texture.height;

            if ((w > 0) && (h > 0)) {
                const rectOnly = (Math.abs(m.b) >= 1e-3) || (Math.abs(m.c) >= 1e-3) || !m.a || !m.d;

                let x0: number, y0: number, x1: number, y1: number;

                if (rectOnly) {
                    // conservative: bounding box of the four transformed corners
                    const xs = [m.tx, m.tx + (m.a * w), m.tx + (m.c * h), m.tx + (m.a * w) + (m.c * h)];
                    const ys = [m.ty, m.ty + (m.b * w), m.ty + (m.d * h), m.ty + (m.b * w) + (m.d * h)];

                    x0 = Math.min(...xs); x1 = Math.max(...xs);
                    y0 = Math.min(...ys); y1 = Math.max(...ys);
                } else {
                    x0 = Math.min(m.tx, m.tx + (m.a * w)); x1 = Math.max(m.tx, m.tx + (m.a * w));
                    y0 = Math.min(m.ty, m.ty + (m.d * h)); y1 = Math.max(m.ty, m.ty + (m.d * h));
                }

                parts.push({ texture, a: m.a, d: m.d, tx: m.tx, ty: m.ty, x0, y0, x1, y1, rectOnly });
            }
        }
    }

    for (const child of node.children) collectParts(child as Container, m, parts);
};

// CPU-composed avatar pose masks, keyed by the composed RenderTexture's source. capture()
// taps every avatar host render (= every pose-key content change, the imaging cache's own
// invalidation), snapshots part placements synchronously, and composes the alpha grid from
// the parts' CPU asset masks at idle — zero GPU readback anywhere. While composition is
// pending, test() answers from the part-rect union: tighter than the AABB, never looser.
export class AvatarHitmaskRegistry {
    private _states = new WeakMap<TextureSource, PoseMaskState>();
    // composed masks memoized per source by part layout: blink/talk loops re-capture
    // identical layouts, so a hit installs the mask with no pending window at all
    private _memos = new WeakMap<TextureSource, Map<string, Uint8Array>>();
    // captured sources are repainted in place; the generation keys memo entries that
    // chain through them (asset masks are immutable, so texture uid suffices there)
    private _generations = new WeakMap<TextureSource, number>();

    private static MEMO_LIMIT = 4;

    // host render tap: replaces any previous capture for this target (in-place repaints
    // and arena reuse both land here, so stale masks cannot survive a content change)
    public capture(container: Container, target: RenderTexture | Texture): void {
        const source = target.source;

        if (!source) return;

        const parts: PartPlacement[] = [];

        collectParts(container, Matrix.IDENTITY, parts);

        this._generations.set(source, (this._generations.get(source) ?? 0) + 1);

        const state: PoseMaskState = {
            width: target.width,
            height: target.height,
            parts,
            mask: this.memoLookup(source, this.layoutKey(target.width, target.height, parts)),
            scheduled: false,
            attempts: 0,
        };

        this._states.set(source, state);

        // part atlases are shared across every avatar: warm once, compose cheap forever
        for (const part of parts) warmHitmask(part.texture);

        // eager: the first hit test after a repaint must not pay the rect fallback
        this.scheduleCompose(source, state);
    }

    public has(source: TextureSource | null | undefined): boolean {
        return !!source && this._states.has(source);
    }

    // undefined = not an avatar-composed texture (caller falls back to the generic path);
    // boolean = decided. localX/Y are the Picker's texture-local integer coords.
    public test(texture: Texture, localX: number, localY: number, tolerance: number): boolean | undefined {
        const source = texture.source;

        if (!source) return undefined;

        const state = this._states.get(source);

        if (!state) return undefined;

        if (state.mask) {
            const dx = localX | 0;
            const dy = localY | 0;

            if ((dx < 0) || (dy < 0) || (dx >= state.width) || (dy >= state.height)) return false;

            return state.mask[dx + (dy * state.width)] >= tolerance;
        }

        this.scheduleCompose(source, state);

        for (const part of state.parts) {
            if ((localX >= part.x0) && (localX < part.x1) && (localY >= part.y0) && (localY < part.y1)) return true;
        }

        return false;
    }

    private scheduleCompose(source: TextureSource, state: PoseMaskState): void {
        if (state.scheduled || state.mask) return;

        state.scheduled = true;

        scheduleIdleTask(() => {
            state.scheduled = false;

            // superseded by a newer capture while queued
            if (this._states.get(source) !== state) return;

            this.compose(source, state);
        });
    }

    private compose(source: TextureSource, state: PoseMaskState): void {
        const grids: PartGrid[] = [];

        for (const part of state.parts) {
            const grid = this.bindPart(part);

            // a dependency mask is still building: retry at idle, rect fallback stands
            if (!grid) {
                if (++state.attempts < MAX_COMPOSE_ATTEMPTS) this.scheduleCompose(source, state);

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
                    const alpha = part.rectOnly ? 255 : grid.sample(((x + 0.5) - part.tx) / part.a, ((y + 0.5) - part.ty) / part.d);

                    if (alpha > mask[x + row]) mask[x + row] = alpha;
                }
            }
        }

        state.mask = mask;

        // key recomputed NOW: a chained dep recaptured while queued must not poison the memo
        this.memoStore(source, this.layoutKey(width, height, state.parts), mask);
    }

    // per-part everything compose consumes: sampler identity (uid + chained generation),
    // transform, and the AABB (rectOnly composes the AABB, which b/c shaped)
    private layoutKey(width: number, height: number, parts: PartPlacement[]): string {
        let key = `${width}x${height}`;

        for (const part of parts) {
            const gen = this._generations.get(part.texture.source);

            key += `|${part.texture.uid}:${part.a}:${part.d}:${part.tx}:${part.ty}:${part.x0}:${part.y0}:${part.x1}:${part.y1}:${part.rectOnly ? 1 : 0}${(gen === undefined) ? '' : `:g${gen}`}`;
        }

        return key;
    }

    private memoLookup(source: TextureSource, key: string): Uint8Array | null {
        const memo = this._memos.get(source);
        const mask = memo?.get(key);

        if (!memo || !mask) return null;

        // LRU bump; masks are never mutated after compose, sharing across states is safe
        memo.delete(key);
        memo.set(key, mask);

        return mask;
    }

    private memoStore(source: TextureSource, key: string, mask: Uint8Array): void {
        let memo = this._memos.get(source);

        if (!memo) {
            memo = new Map();
            this._memos.set(source, memo);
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
        const chained = this._states.get(source);

        if (chained) {
            const mask = chained.mask;

            if (!mask) {
                // nothing else demands a part target's compose; without this the outer
                // retry loop exhausts its attempts and rects stand forever (h_50 chains)
                this.scheduleCompose(source, chained);

                return null;
            }

            const width = chained.width;
            const height = chained.height;

            return {
                sample: (u, v) => {
                    const px = Math.floor(u);
                    const py = Math.floor(v);

                    return ((px < 0) || (py < 0) || (px >= width) || (py >= height)) ? 0 : mask[px + (py * width)];
                },
            };
        }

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

                if ((fx < 0) || (fy < 0) || (fx >= frame.width) || (fy >= frame.height)) return 0;

                const px = Math.floor((frame.x + fx) * res);
                const py = Math.floor((frame.y + fy) * res);

                return ((px < 0) || (py < 0) || (px >= width) || (py >= height)) ? 0 : mask[px + (py * width)];
            },
        };
    }
}

let registry: AvatarHitmaskRegistry | null = null;

export const GetAvatarHitmasks = (): AvatarHitmaskRegistry => (registry ??= new AvatarHitmaskRegistry());

const CAPTURED = Symbol('avatarHitCapture');

type Markable = AvatarRasterHost & { [CAPTURED]?: boolean };

// pure delegation plus the capture tap on render; behavior of the wrapped host is unchanged
class CapturingAvatarRasterHost implements AvatarRasterHost {
    private _inner: AvatarRasterHost;
    private _registry: AvatarHitmaskRegistry;

    constructor(inner: AvatarRasterHost, target: AvatarHitmaskRegistry) {
        this._inner = inner;
        this._registry = target;
    }

    public lease(width: number, height: number): AvatarTextureHandle {
        return this._inner.lease(width, height);
    }

    public render(container: Container, target: RenderTexture): void {
        this._registry.capture(container, target);
        this._inner.render(container, target);
    }

    public reclaimTree(tree: Container): void {
        this._inner.reclaimTree(tree);
    }

    public extractImage(source: Container | Texture): Promise<ImageLike> {
        return this._inner.extractImage(source);
    }

    public extractBase64(source: Container | Texture): Promise<string> {
        return this._inner.extractBase64(source);
    }

    public now(): number {
        return this._inner.now();
    }
}

// idempotent install around whatever host is active; called from Picker.attach so it runs
// after NitroStage's host wiring and never in headless (imager) contexts
export const ensureAvatarHitCapture = (target: AvatarHitmaskRegistry = GetAvatarHitmasks()): void => {
    const current = GetAvatarRasterHost() as Markable;

    if (current[CAPTURED]) return;

    const wrapped = new CapturingAvatarRasterHost(current, target) as Markable;

    wrapped[CAPTURED] = true;

    SetAvatarRasterHost(wrapped);
};
