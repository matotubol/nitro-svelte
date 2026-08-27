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
    idleSince: number;
};

// Size-bucketed RenderTexture pool. Released textures re-enter the free list only on the
// NEXT frame's reclaim flush; invalidateAll drops everything without GPU destroys (device gone).
export class TextureArena implements LeaseBackend {
    private _free: Map<string, FreeEntry[]> = new Map();
    private _reclaim: ReclaimQueue;
    private _createTexture: TextureFactory;
    private _idleEvictFrames: number;
    private _generation = 0;
    private _frame = 0;
    private _liveLeases = 0;
    private _bytes = 0;

    constructor(
        reclaim: ReclaimQueue,
        createTexture?: TextureFactory,
        idleEvictFrames: number = 300,
    ) {
        this._reclaim = reclaim;
        this._createTexture =
            createTexture ??
            ((width, height) => RenderTexture.create({ width, height }));
        this._idleEvictFrames = idleEvictFrames;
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

            return new TextureLease(entry.texture, this, this._generation);
        }

        const texture = this._createTexture(width, height);

        this._bytes += width * height * 4;
        this._liveLeases++;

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

            bucket.push({ texture, bytes, idleSince: this._frame });
        });
    }

    // called once per frame from the reclaim phase, before the queue flush
    public advanceFrame(): void {
        this._frame++;
    }

    // runs inside the reclaim phase; destroys are queued so they land on the NEXT flush
    public evictIdle(): void {
        for (const [key, bucket] of this._free) {
            for (let i = bucket.length - 1; i >= 0; i--) {
                const entry = bucket[i];

                if (this._frame - entry.idleSince < this._idleEvictFrames) continue;

                bucket.splice(i, 1);

                this._bytes -= entry.bytes;

                this._reclaim.add(() => TextureUtils.destroyTexture(entry.texture));
            }

            if (!bucket.length) this._free.delete(key);
        }
    }

    // device loss: GPU objects are already gone — bump generation, drop refs, NO destroy calls
    public invalidateAll(): void {
        this._generation++;
        this._free.clear();
        this._liveLeases = 0;
        this._bytes = 0;
    }
}
