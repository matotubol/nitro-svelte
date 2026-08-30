import type { BindGroup, TextureSource } from 'pixi.js';
import { getTextureBatchBindGroup, RenderTexture, Texture } from 'pixi.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BatchGroupCacheControl } from '../gpu/BatchGroupCacheControl';
import { GpuService } from '../gpu/GpuService';

// Behavior + drift pins for patches/pixi.js@8.20.1.patch: the WebGPU batcher's
// texture-batch bind-group cache is a 4096-entry uid-verified LRU with a bySource
// index, a two-flush graveyard, an EMPTY-padding listener strip, and a control
// surface on the exported function object. This suite imports the INSTALLED pixi
// module, so a pixi upgrade shipped without the patch fails these tests red
// (bun install additionally refuses a version drift under patchedDependencies).
const MAX_ENTRIES = 4096;

const surface = (
    getTextureBatchBindGroup as unknown as {
        cache?: {
            size: number;
            stats(): {
                size: number;
                evictions: number;
                collisions: number;
                graveyard: number;
            };
        };
    }
).cache;

type FakeBatchSource = {
    uid: number;
    source: FakeBatchSource;
    style: { uid: number };
};

const makeSource = (uid: number): FakeBatchSource => {
    const src = { uid, style: { uid: -uid } } as FakeBatchSource;

    src.source = src;

    return src;
};

const call = (sources: FakeBatchSource[], maxTextures = sources.length): BindGroup =>
    getTextureBatchBindGroup(
        sources as unknown as TextureSource[],
        sources.length,
        maxTextures,
    );

const resourcesOf = (group: BindGroup): unknown =>
    (group as unknown as { resources: unknown }).resources;

// FNV-1a over source uids, replicating the patched module's key derivation so
// tests can engineer birthday collisions deterministically
const fnv = (uids: number[]): number => {
    let uid = 2166136261;

    for (const value of uids) {
        uid ^= value;
        uid = Math.imul(uid, 16777619);
        uid >>>= 0;
    }

    return uid;
};

// 16777619 is odd, so it is invertible mod 2^32: for any target key and chosen
// first uid there is exactly one second uid completing a two-member collision
const MOD = 1n << 32n;
const FNV_PRIME_INV = (() => {
    let x = 1n;

    for (let i = 0; i < 6; i++) x = (x * (2n - ((16777619n * x) % MOD) + MOD)) % MOD;

    return x;
})();

const collidingPair = (targetKey: number, firstUid: number): [number, number] => {
    const afterFirst = fnv([firstUid]);
    const preMul = (BigInt(targetKey) * FNV_PRIME_INV) % MOD;
    const secondUid = Number(BigInt(afterFirst) ^ preMul);

    expect(fnv([firstUid, secondUid])).toBe(targetKey);

    return [firstUid, secondUid];
};

describe('patched getTextureBatchBindGroup (TextureBatchGroupCache)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        BatchGroupCacheControl.clear();
    });

    it('drift pin: the control surface exists on the installed pixi module', () => {
        // undefined here means the installed pixi.js lost the patch — see
        // patches/pixi.js@8.20.1.patch and the CLAUDE.md upgrade procedure
        expect(surface).toBeDefined();
        expect(BatchGroupCacheControl.stats()).toEqual({
            size: 0,
            evictions: expect.any(Number) as number,
            collisions: expect.any(Number) as number,
            graveyard: 0,
        });
        expect(surface?.size).toBe(0);
    });

    it('serves repeat keys by identity and distinct keys as distinct groups', () => {
        const a = makeSource(1);
        const first = call([a]);

        expect(call([a])).toBe(first);
        expect(call([makeSource(2)])).not.toBe(first);
        expect(BatchGroupCacheControl.stats().size).toBe(2);
    });

    it('bounds at 4096 entries; overflow evicts the LRU entry to the graveyard', () => {
        const before = BatchGroupCacheControl.stats();
        const first = call([makeSource(1)]);
        const second = call([makeSource(2)]);

        for (let i = 3; i <= MAX_ENTRIES; i++) call([makeSource(i)]);

        expect(BatchGroupCacheControl.stats().size).toBe(MAX_ENTRIES);

        // a hit refreshes LRU position: entry 1 is no longer the eviction candidate
        expect(call([makeSource(1)])).toBe(first);

        call([makeSource(MAX_ENTRIES + 1)]);

        const after = BatchGroupCacheControl.stats();

        expect(after.size).toBe(MAX_ENTRIES);
        expect(after.evictions - before.evictions).toBe(1);
        expect(after.graveyard).toBe(1);
        // the touched entry survived; the true LRU (entry 2) was evicted and rebuilds
        expect(call([makeSource(1)])).toBe(first);
        expect(call([makeSource(2)])).not.toBe(second);
    });

    it('uid-verifies on hit: a forced FNV collision overwrites, never serves wrong', () => {
        const before = BatchGroupCacheControl.stats();
        const setA = [makeSource(101), makeSource(102)];
        const groupA = call(setA);
        const [c, d] = collidingPair(fnv([101, 102]), 103);
        const setB = [makeSource(c), makeSource(d)];
        const groupB = call(setB);

        // same 32-bit key, different uids: the entry was overwritten in place
        expect(groupB).not.toBe(groupA);
        expect(call(setB)).toBe(groupB);
        expect(BatchGroupCacheControl.stats().collisions - before.collisions).toBe(1);
        // the displaced group waits in the graveyard, not destroyed mid-frame
        expect(BatchGroupCacheControl.stats().graveyard).toBe(1);
        expect(resourcesOf(groupA)).toBeTruthy();
        // the overwritten key rebuilds for the original set (evicting B in turn)
        expect(call(setA)).not.toBe(groupA);
    });

    it('evictBySource destroys every entry holding that uid immediately', () => {
        const a = makeSource(10);
        const b = makeSource(11);
        const c = makeSource(12);
        const groupAB = call([a, b]);
        const groupC = call([c]);
        const graveyardBefore = BatchGroupCacheControl.stats().graveyard;

        BatchGroupCacheControl.evictBySource(a as unknown as TextureSource);

        // the source is dying NOW: destroyed on the spot, no graveyard deferral
        expect(resourcesOf(groupAB)).toBeNull();
        expect(BatchGroupCacheControl.stats().graveyard).toBe(graveyardBefore);
        expect(BatchGroupCacheControl.stats().size).toBe(1);
        expect(resourcesOf(groupC)).toBeTruthy();
        // the evicted combination rebuilds cleanly on the next request
        expect(call([a, b])).not.toBe(groupAB);
    });

    it('evict-then-destroy order (V7): a sanctioned death after eviction is warn-free', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;
        const group = getTextureBatchBindGroup([source], 1, 1);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        // eviction runs while the source is fully alive: BindGroup.destroy()
        // detaches only that group's own listeners and nulls its resources
        BatchGroupCacheControl.evictBySource(source);

        expect(resourcesOf(group)).toBeNull();

        texture.destroy(true);

        expect(warn).not.toHaveBeenCalled();
    });

    it('strips the padding listeners a miss build attaches to Texture.EMPTY', () => {
        const emptySource = Texture.EMPTY.source;
        const sourceListeners = emptySource.listenerCount('change');
        const styleListeners = emptySource.style.listenerCount('change');

        // size 1 of maxTextures 4: three padding slots subscribe on EMPTY's
        // immortal source and style — the strip must leave both untouched
        call([makeSource(20)], 4);

        expect(emptySource.listenerCount('change')).toBe(sourceListeners);
        expect(emptySource.style.listenerCount('change')).toBe(styleListeners);
    });

    it('holds graveyard groups for exactly two flushes before destroying them', () => {
        const displaced = call([makeSource(50)]);
        const [c, d] = collidingPair(fnv([50]), 51);

        call([makeSource(c), makeSource(d)]);

        expect(BatchGroupCacheControl.stats().graveyard).toBe(1);

        BatchGroupCacheControl.flushGraveyard();

        // one flush: GpuBatchAdaptor may still hold batch.bindGroup this frame
        expect(resourcesOf(displaced)).toBeTruthy();
        expect(BatchGroupCacheControl.stats().graveyard).toBe(1);

        BatchGroupCacheControl.flushGraveyard();

        expect(resourcesOf(displaced)).toBeNull();
        expect(BatchGroupCacheControl.stats().graveyard).toBe(0);
    });

    it('GpuService.flushFrame drives the graveyard at reclaim cadence', () => {
        const gpu = new GpuService();
        const displaced = call([makeSource(60)]);
        const [c, d] = collidingPair(fnv([60]), 61);

        call([makeSource(c), makeSource(d)]);

        gpu.flushFrame();

        expect(resourcesOf(displaced)).toBeTruthy();

        gpu.flushFrame();

        expect(resourcesOf(displaced)).toBeNull();
    });

    it('clear destroys entries and graveyard immediately (restart: device is gone)', () => {
        const live = call([makeSource(70)]);
        const displaced = call([makeSource(71)]);
        const [c, d] = collidingPair(fnv([71]), 72);

        call([makeSource(c), makeSource(d)]);

        expect(BatchGroupCacheControl.stats().graveyard).toBe(1);

        BatchGroupCacheControl.clear();

        expect(BatchGroupCacheControl.stats().size).toBe(0);
        expect(BatchGroupCacheControl.stats().graveyard).toBe(0);
        expect(resourcesOf(live)).toBeNull();
        expect(resourcesOf(displaced)).toBeNull();
    });
});
