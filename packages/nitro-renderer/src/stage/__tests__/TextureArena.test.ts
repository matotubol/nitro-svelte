import { describe, expect, it } from 'vitest';

import { ReclaimQueue } from '../gpu/ReclaimQueue';
import { TextureArena } from '../gpu/TextureArena';
import { createFakeFactory } from './FakeTexture';

// mirrors GpuService.flushFrame: evict, then flush the reclaim queue
const flushFrame = (arena: TextureArena, reclaim: ReclaimQueue) => {
    arena.evictIdle();
    reclaim.flush();
};

// fake wall clock injected as the arena's `now`; frames and time advance independently
const createArena = (idleEvictMs?: number) => {
    const reclaim = new ReclaimQueue();
    const fakes = createFakeFactory();
    const clock = { now: 0 };
    const arena = new TextureArena(
        reclaim,
        fakes.factory,
        idleEvictMs,
        () => clock.now,
    );

    return {
        arena,
        reclaim,
        advanceClock: (ms: number) => (clock.now += ms),
        ...fakes,
    };
};

describe('TextureArena', () => {
    it('released textures are not reusable in the same frame, only after the next frame flush', () => {
        const { arena, reclaim } = createArena();
        const leaseA = arena.lease(32, 32);
        const texture = leaseA.texture;

        leaseA.release();

        // same frame: pooled texture must not come back yet
        expect(arena.lease(32, 32).texture).not.toBe(texture);

        flushFrame(arena, reclaim);

        // one flush later: re-entry callback still double-buffered
        expect(arena.lease(32, 32).texture).not.toBe(texture);

        flushFrame(arena, reclaim);

        // next frame's flush ran the re-entry: now reusable
        expect(arena.lease(32, 32).texture).toBe(texture);
    });

    it('destroyed entries are never handed out', () => {
        const { arena, reclaim, created } = createArena();
        const lease = arena.lease(32, 32);
        const texture = lease.texture;

        lease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        texture.destroy();

        const fresh = arena.lease(32, 32);

        expect(fresh.texture).not.toBe(texture);
        expect(created.length).toBe(2);
    });

    it('invalidateAll bumps the generation, kills leases and drops free lists without destroys', () => {
        const { arena, reclaim } = createArena();
        const held = arena.lease(32, 32);
        const pooledLease = arena.lease(32, 32);
        const pooledTexture = pooledLease.texture;

        pooledLease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        arena.invalidateAll();

        expect(held.alive).toBe(false);
        // device gone: dropped, never destroyed
        expect(pooledTexture.destroyed).toBe(false);
        expect(arena.leaseCount).toBe(0);
        expect(arena.bytes).toBe(0);

        // pre-invalidate texture must never resurface
        expect(arena.lease(32, 32).texture).not.toBe(pooledTexture);
    });

    it('releasing a stale-generation lease neither pools nor destroys its texture', () => {
        const { arena, reclaim } = createArena();
        const lease = arena.lease(32, 32);
        const texture = lease.texture;

        arena.invalidateAll();

        lease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        expect(texture.destroyed).toBe(false);
        expect(arena.lease(32, 32).texture).not.toBe(texture);
        expect(arena.leaseCount).toBe(1);
    });

    it('evicts pooled textures idle past the ms window, destroying them one flush later', () => {
        const { arena, reclaim, advanceClock } = createArena(3000);
        const lease = arena.lease(32, 32);
        const texture = lease.texture;

        lease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        // pooled now; sitting idle past the window triggers eviction
        advanceClock(3000);
        flushFrame(arena, reclaim);

        // eviction queued the destroy this frame; it must not have run yet
        expect(texture.destroyed).toBe(false);
        expect(arena.bytes).toBe(0);

        flushFrame(arena, reclaim);

        expect(texture.destroyed).toBe(true);
    });

    it('frame rate does not shrink the idle window: many flushes, no time, no evict', () => {
        const { arena, reclaim, advanceClock } = createArena(3000);
        const lease = arena.lease(32, 32);
        const texture = lease.texture;

        lease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        // the >100 fps edge: hundreds of frames inside the window must not evict
        advanceClock(2999);
        for (let i = 0; i < 500; i++) flushFrame(arena, reclaim);

        expect(texture.destroyed).toBe(false);
        expect(arena.lease(32, 32).texture).toBe(texture);
    });

    it('a pooled texture re-leased within the window restarts its idle clock', () => {
        const { arena, reclaim, advanceClock } = createArena(3000);
        const first = arena.lease(32, 32);
        const texture = first.texture;

        first.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        advanceClock(2000);

        const second = arena.lease(32, 32);

        expect(second.texture).toBe(texture);

        second.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        // 2000ms from the ORIGINAL pooling would now be 4000ms total — but the
        // re-lease reset idleSince, so the texture survives
        advanceClock(2000);
        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        expect(texture.destroyed).toBe(false);

        advanceClock(1000);
        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        expect(texture.destroyed).toBe(true);
    });

    it('tracks lease count and arena bytes', () => {
        const { arena, reclaim } = createArena();
        const leaseA = arena.lease(32, 32);
        const leaseB = arena.lease(16, 16);

        expect(arena.leaseCount).toBe(2);
        expect(arena.bytes).toBe(32 * 32 * 4 + 16 * 16 * 4);

        leaseA.release();
        leaseB.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        // pooled textures still count as owned bytes, but not as live leases
        expect(arena.leaseCount).toBe(0);
        expect(arena.bytes).toBe(32 * 32 * 4 + 16 * 16 * 4);
    });
});
