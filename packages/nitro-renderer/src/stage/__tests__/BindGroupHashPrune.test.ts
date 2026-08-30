import { BindGroupSystem } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Behavior + drift pins for patches/pixi.js@8.20.1.patch: BindGroupSystem._hash
// entries carry a per-key lastUsed ms stamp and a postrender() sweep prunes
// entries unused for over 60 s at a 30 s cadence. This suite imports the
// INSTALLED pixi module, so a pixi upgrade shipped without the patch fails red.
// The system is exercised bare (no device): getBindGroup's hit path and
// postrender never touch _gpu, which is exactly the import-safety the patch
// guarantees for WebGL/headless.
type PatchedBindGroupSystem = {
    _hash: Record<string, unknown> | null;
    _lastUsed: Record<string, number>;
    _createBindGroup: (key: string, ...rest: unknown[]) => unknown;
    getBindGroup: (group: unknown, program: unknown, groupIndex: number) => unknown;
    postrender: () => void;
    cacheStats: { size: number; pruned: number };
};

const makeSystem = (): PatchedBindGroupSystem =>
    new BindGroupSystem(null as never) as unknown as PatchedBindGroupSystem;

// getBindGroup keys as `${group._key}:${program._layoutKey << 4 | groupIndex}`
const fakeGroup = { _key: 'k' };
const fakeProgram = { _layoutKey: 0 };
const KEY = 'k:0';

const T0 = 1_000_000;

describe('patched BindGroupSystem._hash pruning', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(T0);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('drift pin: the prune surface exists on the installed pixi module', () => {
        const system = makeSystem();

        // failures here mean the installed pixi.js lost the patch — see
        // patches/pixi.js@8.20.1.patch and the CLAUDE.md upgrade procedure
        expect(typeof system.postrender).toBe('function');
        expect(system.cacheStats).toEqual({ size: 0, pruned: 0 });
    });

    it('stamps a per-key lastUsed on every getBindGroup', () => {
        const system = makeSystem();
        const gpuBindGroup = {};

        system._hash![KEY] = gpuBindGroup;

        expect(system.getBindGroup(fakeGroup, fakeProgram, 0)).toBe(gpuBindGroup);
        expect(system._lastUsed[KEY]).toBe(T0);
    });

    it('prunes entries unused for over 60 s, sweeping at a 30 s cadence', () => {
        const system = makeSystem();

        system._hash![KEY] = {};
        system.getBindGroup(fakeGroup, fakeProgram, 0);

        // 45 s unused: first sweep runs but the entry is inside the 60 s window
        vi.setSystemTime(T0 + 45_000);
        system.postrender();

        expect(system.cacheStats).toEqual({ size: 1, pruned: 0 });

        // 65 s unused, but only 20 s since the last sweep: cadence skips the pass
        vi.setSystemTime(T0 + 65_000);
        system.postrender();

        expect(system.cacheStats).toEqual({ size: 1, pruned: 0 });

        // next sweep lands: the orphaned entry ages out, its wrapper freed for GC
        vi.setSystemTime(T0 + 80_000);
        system.postrender();

        expect(system.cacheStats).toEqual({ size: 0, pruned: 1 });
        expect(system._hash![KEY]).toBeUndefined();
        expect(system._lastUsed[KEY]).toBeUndefined();
    });

    it('keeps entries that stay in use: live batches re-stamp every execute', () => {
        const system = makeSystem();

        system._hash![KEY] = {};
        system._hash!['stale:0'] = {};
        system._lastUsed['stale:0'] = T0;

        // the live key is re-stamped just before the sweep, the stale one is not
        vi.setSystemTime(T0 + 70_000);
        system.getBindGroup(fakeGroup, fakeProgram, 0);
        system.postrender();

        expect(system.cacheStats).toEqual({ size: 1, pruned: 1 });
        expect(system._hash![KEY]).toBeDefined();
        expect(system._hash!['stale:0']).toBeUndefined();
    });

    it('stamps unstamped entries defensively instead of pruning them blind', () => {
        const system = makeSystem();

        system._hash![KEY] = {};

        // no getBindGroup ran: the sweep stamps the entry now rather than guess
        vi.setSystemTime(T0 + 100_000);
        system.postrender();

        expect(system.cacheStats).toEqual({ size: 1, pruned: 0 });
        expect(system._lastUsed[KEY]).toBe(T0 + 100_000);

        // from that stamp the normal window applies
        vi.setSystemTime(T0 + 200_000);
        system.postrender();

        expect(system.cacheStats).toEqual({ size: 0, pruned: 1 });
    });

    it('recreates a pruned key on the next miss', () => {
        const system = makeSystem();
        const recreated = {};

        system._hash![KEY] = {};
        system.getBindGroup(fakeGroup, fakeProgram, 0);

        vi.setSystemTime(T0 + 120_000);
        system.postrender();

        expect(system.cacheStats.size).toBe(0);

        const create = vi
            .spyOn(system, '_createBindGroup')
            .mockImplementation((key: string) => {
                system._hash![key] = recreated;

                return recreated;
            });

        expect(system.getBindGroup(fakeGroup, fakeProgram, 0)).toBe(recreated);
        expect(create).toHaveBeenCalledWith(KEY, fakeGroup, fakeProgram, 0);
        expect(system._lastUsed[KEY]).toBe(T0 + 120_000);
    });
});
