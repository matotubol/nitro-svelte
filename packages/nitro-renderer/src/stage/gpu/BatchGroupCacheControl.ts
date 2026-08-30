import type { TextureSource } from 'pixi.js';
import { getTextureBatchBindGroup } from 'pixi.js';

export type BatchGroupCacheStats = {
    size: number;
    evictions: number;
    collisions: number;
    graveyard: number;
};

type BatchGroupCacheSurface = {
    readonly size: number;
    stats(): BatchGroupCacheStats;
    evictBySource(source: TextureSource): void;
    flushGraveyard(): void;
    clear(): void;
};

// The ONLY importer of pixi's getTextureBatchBindGroup (lint-enforced): typed
// wrapper over the control surface patches/pixi.js@8.20.1.patch attaches to the
// exported function object. The patch bounds the WebGPU batcher's texture-batch
// bind-group cache (4096-entry uid-verified LRU + two-flush graveyard); this
// module is where the renderer drives it:
// - evictBySource runs BEFORE a sanctioned texture death so the dying source's
//   cached groups are destroyed first. Safety argument: BindGroup.destroy()
//   detaches only that group's own listeners and nulls its resources — harmless
//   ahead of the source's own destroy; no 'change'/'destroy' event-ordering
//   subtlety is involved because the eviction precedes the destroy entirely.
// - flushGraveyard runs once per frame from GpuService.flushFrame, after the
//   reclaim flush — LRU evictees hold their group two flushes because
//   GpuBatchAdaptor caches batch.bindGroup across frames.
// - clear runs inside GpuService.destroyRenderer: module state must never cross
//   devices, and a dead device's groups are destroyed immediately, no graveyard.
function surface(): BatchGroupCacheSurface {
    const cache = (
        getTextureBatchBindGroup as unknown as { cache?: BatchGroupCacheSurface }
    ).cache;

    if (!cache) {
        throw new Error(
            'pixi patch missing: getTextureBatchBindGroup.cache is undefined — the ' +
                'installed pixi.js was built without patches/pixi.js@8.20.1.patch',
        );
    }

    return cache;
}

export const BatchGroupCacheControl = {
    evictBySource(source: TextureSource): void {
        surface().evictBySource(source);
    },
    flushGraveyard(): void {
        surface().flushGraveyard();
    },
    clear(): void {
        surface().clear();
    },
    stats(): BatchGroupCacheStats {
        return surface().stats();
    },
};
