import type { Renderer, TextureSource } from 'pixi.js';
import { Texture } from 'pixi.js';

import { isAtlasSlotTexture } from '../../utils/AtlasSlotBrand';
import { TextureReadback } from '../../utils/TextureReadback';

type MaskStatus = 'pending' | 'ready' | 'failed';

type MaskState = {
    status: MaskStatus;
    version: number;
    // alpha byte per PHYSICAL pixel; stride is the physical width (legacy stride bug fixed)
    mask: Uint8Array | null;
    width: number;
    height: number;
};

// idle scheduling: never build masks on the event path; the timeout bounds how long a
// saturated frame loop can starve mask builds (a click could land in that window)
export const scheduleIdleTask = (cb: () => void): void => {
    const ric = (
        globalThis as {
            requestIdleCallback?: (
                cb: () => void,
                options?: { timeout: number },
            ) => number;
        }
    ).requestIdleCallback;

    if (typeof ric === 'function') ric(cb, { timeout: 100 });
    else setTimeout(cb, 16);
};

// masks are pure functions of the source: one shared store dedupes rooms/previews.
// MODULE-GLOBAL by design (every AlphaHitmapCache instance, every room, every preview
// shares it), which is exactly why an AtlasArena slot must never reach it: a slot's
// source is a 2048² page serving ~315 unrelated avatar frames, so one entry would be a
// 4 MB whole-page mask shared by all of them — and, because a slot's content version is
// not observable here, never invalidated. Both entry points refuse a branded slot; the
// avatar path is AvatarHitmaskRegistry, which keys by Texture.
const STATES = new WeakMap<TextureSource, MaskState>();

const storeAlpha = (
    state: MaskState,
    rgba: Uint8Array | Uint8ClampedArray,
    width: number,
    height: number,
): void => {
    const alpha = new Uint8Array(width * height);

    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[(i << 2) + 3];

    state.mask = alpha;
    state.width = width;
    state.height = height;
    state.status = 'ready';
};

// raw RGBA living on the source itself (BufferImageSource keeps it in .resource)
const rawBytes = (source: TextureSource): Uint8Array | Uint8ClampedArray | null => {
    const probe = source as unknown as { data?: unknown; resource?: unknown };

    if (probe.data instanceof Uint8Array || probe.data instanceof Uint8ClampedArray)
        return probe.data;
    if (
        probe.resource instanceof Uint8Array ||
        probe.resource instanceof Uint8ClampedArray
    )
        return probe.resource;

    return null;
};

// CPU-backed sources (asset textures): no GPU involved at all
const buildFromCpu = (source: TextureSource, state: MaskState): boolean => {
    const width = source.pixelWidth;
    const height = source.pixelHeight;
    const bytes = rawBytes(source);

    if (bytes) {
        if (bytes.length < width * height * 4) return false;

        storeAlpha(state, bytes, width, height);

        return true;
    }

    const resource = (source as unknown as { resource?: unknown }).resource;

    if (!resource || typeof OffscreenCanvas === 'undefined') return false;

    // ImageBitmap / HTMLImageElement / canvas resources are all drawable
    try {
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext('2d', { willReadFrequently: true });

        if (!context) return false;

        context.drawImage(resource as CanvasImageSource, 0, 0);

        const image = context.getImageData(0, 0, width, height);

        storeAlpha(state, image.data, width, height);

        return true;
    } catch {
        return false;
    }
};

// Alpha masks per TextureSource for pixel-accurate picking, built ASYNC off the event
// path. CPU-backed sources decode via OffscreenCanvas/getImageData in idle callbacks;
// RenderTexture-style sources get one deferred GPU extract per content version. While a
// mask is pending, test() returns null and the caller's AABB result stands.
export class AlphaHitmapCache {
    private _getRenderer: () => Renderer | null;

    constructor(getRenderer: () => Renderer | null) {
        this._getRenderer = getRenderer;
    }

    // legacy ExtendedSprite.containsXY tail; localX/Y are frame-contained local coords.
    // true/false = decided; null = mask pending (AABB stands). contentVersion invalidates
    // render-target masks whose source is re-blitted in place.
    public test(
        texture: Texture,
        localX: number,
        localY: number,
        tolerance: number,
        contentVersion: number = 0,
    ): boolean | null {
        const source = texture.source;

        if (!source) return false;

        // an atlas slot: source keying would alias ~315 avatars onto one page mask.
        // null = undecided, so the caller's AABB result stands (Picker also intercepts
        // slots one branch earlier; this is the barrier for every other caller)
        if (isAtlasSlotTexture(texture)) return null;

        // Transparent trim padding is outside the rendered quad, even while the
        // source mask is pending. Never let it sample neighboring atlas frames.
        const bounds = texture.trim ?? texture.orig;
        const frameX = localX - (texture.trim?.x ?? 0);
        const frameY = localY - (texture.trim?.y ?? 0);
        if (frameX < 0 || frameY < 0 || frameX >= bounds.width || frameY >= bounds.height)
            return false;

        let state = STATES.get(source);

        if (!state || state.version !== contentVersion) {
            state = {
                status: 'pending',
                version: contentVersion,
                mask: null,
                width: 0,
                height: 0,
            };

            STATES.set(source, state);
            this.schedule(source, state);
        }

        if (state.status === 'failed') return false;
        if (state.status !== 'ready' || !state.mask) return null;

        // Sample texel centers through the rendered quad's UVs. This handles
        // packed rotations and trims without treating atlas neighbors as furniture.
        const resolution = source.resolution;
        const u = (Math.floor(frameX * resolution) + 0.5) / (bounds.width * resolution);
        const v = (Math.floor(frameY * resolution) + 0.5) / (bounds.height * resolution);
        const uv = texture.uvs;
        const dx = Math.floor((uv.x0 + u * (uv.x1 - uv.x0) + v * (uv.x3 - uv.x0)) * state.width);
        const dy = Math.floor((uv.y0 + u * (uv.y1 - uv.y0) + v * (uv.y3 - uv.y0)) * state.height);

        if (dx < 0 || dy < 0 || dx >= state.width || dy >= state.height) return false;

        return state.mask[dx + dy * state.width] >= tolerance;
    }

    private schedule(source: TextureSource, state: MaskState): void {
        scheduleIdleTask(() => {
            // superseded by a newer content version while queued
            if (STATES.get(source) !== state) return;
            if (source.destroyed) {
                state.status = 'failed';

                return;
            }

            try {
                if (!buildFromCpu(source, state)) this.buildFromGpu(source, state);
            } catch {
                state.status = 'failed';
            }
        });
    }

    // render-target sources (billboard leases): deferred buffer readback, never in an
    // event handler. Async settles re-check ownership (leak rule 3): a newer content
    // version, or a source death, while the copy was in flight must not write back.
    private buildFromGpu(source: TextureSource, state: MaskState): void {
        const renderer = this._getRenderer();

        if (!renderer) {
            state.status = 'failed';

            return;
        }

        // whole-source wrapper so all frames of the source share one mask (legacy parity)
        const wrapper = new Texture({ source });

        TextureReadback.readTexturePixels(renderer, wrapper)
            .then(result => {
                if (STATES.get(source) !== state || source.destroyed) return;

                storeAlpha(state, result.pixels, result.width, result.height);
            })
            .catch(() => {
                if (STATES.get(source) !== state) return;

                state.status = 'failed';
            })
            .finally(() => {
                // CPU-side wrapper only; the source stays untouched
                wrapper.destroy(false);
            });
    }
}

// warm at object-add: CPU sources build their mask before the first hover ever asks.
// Render-target sources are skipped (avatar poses have their own path; the rest stay lazy).
export const warmHitmask = (texture: Texture | null | undefined): void => {
    // Highest-frequency write path in the app (ObjectNode runs it on every texture-dirty
    // apply, for every sprite including every avatar's atlas slot). A slot warmed here
    // would install a page-keyed entry at version 0, which nothing can ever supersede —
    // one accidental warm pins the wrong mask for every frame on that page for the whole
    // session. It currently no-ops for a slot only because a `RenderTexture.create`
    // source carries neither `.data` nor `.resource`; that is pixi's business, not ours.
    if (isAtlasSlotTexture(texture)) return;

    const source = texture?.source;

    if (!source || STATES.has(source)) return;

    const probe = source as unknown as { data?: unknown; resource?: unknown };

    if (!probe.data && !probe.resource) return;

    const state: MaskState = {
        status: 'pending',
        version: 0,
        mask: null,
        width: 0,
        height: 0,
    };

    STATES.set(source, state);
    scheduleIdleTask(() => {
        if (STATES.get(source) !== state) return;

        try {
            // unbuildable here: forget it so an on-demand test() can try its GPU path
            if (source.destroyed || !buildFromCpu(source, state)) STATES.delete(source);
        } catch {
            STATES.delete(source);
        }
    });
};

// pose-mask composition support: a ready alpha grid or null; never starts GPU work
export const peekHitmask = (
    source: TextureSource,
): { mask: Uint8Array; width: number; height: number } | null => {
    const state = STATES.get(source);

    if (!state || state.status !== 'ready' || !state.mask) return null;

    return { mask: state.mask, width: state.width, height: state.height };
};
