import type { Texture } from 'pixi.js';
import { RenderTexture } from 'pixi.js';

import { TextureUtils } from '../../utils/TextureUtils';
import type { ReclaimQueue } from './ReclaimQueue';
import type { LeaseBackend } from './TextureLease';
import { TextureLease } from './TextureLease';

export type TextureFactory = (width: number, height: number) => Texture;

type FreeEntry = {
    texture: Texture;
    bytes: number;
    idleSince: number; // wall-clock ms (arena `now()`), not frames
};

// Size-bucketed RenderTexture pool. Released textures re-enter the free list only on the
// NEXT frame's reclaim flush; invalidateAll issues no GPU destroy (device gone) but does
// retire the textures a sprite may still be holding — see the method.
// The idle window is wall-clock ms — a frame denomination would shrink the real window
// on high-refresh displays (>100 fps halves it) and stretch it in hidden tabs.
export class TextureArena implements LeaseBackend {
    private _free: Map<string, FreeEntry[]> = new Map();
    private _reclaim: ReclaimQueue;
    private _createTexture: TextureFactory;
    private _idleEvictMs: number;
    private _now: () => number;
    private _generation = 0;
    private _liveLeases = 0;
    // Textures handed out and not yet back in a free bucket — what `invalidateAll` has
    // to retire, because a lease that outlives its device is the one reference the arena
    // cannot reach by dropping its own. Deliberately NOT the same quantity as
    // `_liveLeases`: that one is "live composed targets" for the overlay and drops the
    // moment the holder lets go, while this one has to keep a released texture until the
    // deferred flush actually returns it to the pool — the window in which a sprite may
    // still be displaying it is exactly the window in which it still needs retiring.
    private _leased = new Set<Texture>();
    private _bytes = 0;

    constructor(
        reclaim: ReclaimQueue,
        createTexture?: TextureFactory,
        idleEvictMs: number = 3000,
        now: () => number = () => performance.now(),
    ) {
        this._reclaim = reclaim;
        this._createTexture =
            createTexture ??
            // autoGarbageCollect stated, not inherited: pixi's GC calls unload(), not
            // destroy(), so a mis-flagged pooled target would silently re-upload blank
            ((width, height) =>
                RenderTexture.create({ width, height, autoGarbageCollect: false }));
        this._idleEvictMs = idleEvictMs;
        this._now = now;
    }

    public get generation(): number {
        return this._generation;
    }

    public get leaseCount(): number {
        return this._liveLeases;
    }

    public get bytes(): number {
        return this._bytes;
    }

    public lease(width: number, height: number): TextureLease {
        const bucket = this._free.get(`${width}x${height}`);

        while (bucket && bucket.length) {
            const entry = bucket.pop();

            if (!entry) continue;

            // destroyed entries never leave the pool
            if (entry.texture.destroyed) {
                this._bytes -= entry.bytes;

                continue;
            }

            this._liveLeases++;
            this._leased.add(entry.texture);

            return new TextureLease(entry.texture, this, this._generation);
        }

        const texture = this._createTexture(width, height);

        this._bytes += width * height * 4;
        this._liveLeases++;
        this._leased.add(texture);

        return new TextureLease(texture, this, this._generation);
    }

    public handleFinalRelease(lease: TextureLease): void {
        // stale generation: texture belongs to a dead device — drop, never destroy or pool
        if (lease.generation !== this._generation) return;

        this._liveLeases--;

        const texture = lease.texture;
        const bytes = texture.width * texture.height * 4;

        this._reclaim.add(() => {
            if (lease.generation !== this._generation) return;

            // it leaves the retire registry at the moment it becomes REUSABLE, not at
            // release: until this flush a sprite may still be displaying it, which is
            // the entire reason the return is deferred — and it is exactly the window in
            // which an `invalidateAll` still has to retire it
            this._leased.delete(texture);

            if (texture.destroyed) {
                this._bytes -= bytes;

                return;
            }

            const key = `${texture.width}x${texture.height}`;
            let bucket = this._free.get(key);

            if (!bucket) {
                bucket = [];

                this._free.set(key, bucket);
            }

            bucket.push({ texture, bytes, idleSince: this._now() });
        });
    }

    // runs inside the reclaim phase; destroys are queued so they land on the NEXT flush
    public evictIdle(): void {
        const now = this._now();

        for (const [key, bucket] of this._free) {
            for (let i = bucket.length - 1; i >= 0; i--) {
                const entry = bucket[i];

                if (now - entry.idleSince < this._idleEvictMs) continue;

                bucket.splice(i, 1);

                this._bytes -= entry.bytes;

                this._reclaim.add(() => TextureUtils.destroyTexture(entry.texture));
            }

            if (!bucket.length) this._free.delete(key);
        }
    }

    /**
     * Device loss: bump the generation, retire the outstanding leases, drop the pool. No
     * GPU destroy is issued — those objects went with the device.
     *
     * Pooled entries are only dropped: nothing is displaying a free texture, so the JS
     * wrappers are unreferenced and collect. An outstanding lease is the opposite case
     * and the one the arena cannot fix by dropping its own reference — the holder keeps
     * the Texture, `handleFinalRelease` returns early for its stale generation, and pixi
     * checks `destroyed` nowhere on the bind path, so the first frame on the NEW device
     * re-allocates the full texture for a lease nothing will ever release. Same mechanism
     * as `AtlasArena.invalidateAll` at a smaller unit (a 90x130 spilled avatar frame is
     * 46 KB against a page's 16 MiB) and with no shared source, so it leaks only what the
     * stale sprite is actually displaying — but it is permanent per restart just the
     * same, and the atlas SPILLS here for the whole restart window, which is what makes
     * these the stale holders of the next one. `TextureUtils.retireLostTexture` carries
     * the argument and the pixi citations.
     */
    public invalidateAll(): void {
        this._generation++;

        for (const texture of this._leased) TextureUtils.retireLostTexture(texture);

        this._leased.clear();
        this._free.clear();
        this._liveLeases = 0;
        this._bytes = 0;
    }
}
