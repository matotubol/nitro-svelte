import { RenderTexture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TexturePool } from '../../utils/TexturePool';
import { TextureUtils } from '../../utils/TextureUtils';
import { ReclaimQueue } from '../gpu/ReclaimQueue';
import { TextureArena } from '../gpu/TextureArena';
import { createFakeFactory, type FakeTexture } from './FakeTexture';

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

    it('invalidateAll retires the OUTSTANDING leases and only drops the pool', () => {
        const { arena, reclaim } = createArena();
        const held = arena.lease(32, 32);
        const heldTexture = held.texture as unknown as FakeTexture;
        const pooledLease = arena.lease(32, 32);
        const pooledTexture = pooledLease.texture as unknown as FakeTexture;

        pooledLease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        arena.invalidateAll();

        expect(held.alive).toBe(false);

        // An outstanding lease is the ONE reference the arena cannot reach by dropping
        // its own: the holder keeps the Texture, its stale-generation release is a
        // no-op, and pixi checks `destroyed` nowhere on the bind path — so a sprite
        // still displaying it would make the NEXT device re-allocate the full texture
        // for a lease nothing will ever release.
        expect(heldTexture.destroyed).toBe(true);
        expect(heldTexture.source.width).toBe(1);
        expect(heldTexture.source.height).toBe(1);
        // destroy(FALSE): destroy(true) nulls `_source`, and Batcher.break reads
        // `texture._source.uid` unconditionally on a stale sprite
        expect(heldTexture.source.destroyed).toBe(false);

        // a pooled texture is displayed by nobody, so dropping the reference is the
        // whole of it — retiring one would be work with no holder to protect
        expect(pooledTexture.destroyed).toBe(false);
        expect(pooledTexture.source.width).toBe(32);

        expect(arena.leaseCount).toBe(0);
        expect(arena.bytes).toBe(0);

        // pre-invalidate texture must never resurface
        expect(arena.lease(32, 32).texture).not.toBe(pooledTexture);
    });

    // the retire registry deliberately keeps a texture until the deferred flush puts it
    // back in the pool, NOT until release: that window is exactly when a sprite may
    // still be displaying it, so it is exactly when it still needs retiring
    it('a lease released but not yet pooled is still retired by invalidateAll', () => {
        const { arena, reclaim } = createArena();
        const lease = arena.lease(32, 32);
        const texture = lease.texture as unknown as FakeTexture;

        lease.release();

        arena.invalidateAll();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        expect(texture.destroyed).toBe(true);
        expect(texture.source.width).toBe(1);
    });

    it('a lease released AFTER invalidateAll is neither pooled nor retired twice', () => {
        const { arena, reclaim } = createArena();
        const lease = arena.lease(32, 32);
        const texture = lease.texture as unknown as FakeTexture;

        arena.invalidateAll();

        // already retired by the invalidation above; the stale-generation release must
        // add nothing to it and must never re-list the cell
        expect(texture.destroyed).toBe(true);

        lease.release();

        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        expect(texture.source.destroyed).toBe(false);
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

// Every RenderTexture this repo mints is written once and owned by an explicit release
// path, so none of them may be GC-eligible: pixi's texture GC calls `unload()`, not
// `destroy()`, and an unloaded render target silently re-uploads BLANK — no error, no
// failing gate, just a target that stopped having pixels. The rule is stated at all
// four factories and asserted at all four: the three below, plus AtlasArena's page
// factory in AvatarRasterHost.test.ts. These run the DEFAULT factories, which the
// arena's own cases above never touch because they inject `createTexture`.
describe('the RenderTexture factories opt out of pixi texture GC', () => {
    afterEach(() => vi.restoreAllMocks());

    it('TextureArena mints its pooled targets with autoGarbageCollect false', () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const arena = new TextureArena(new ReclaimQueue());
        const lease = arena.lease(48, 24);

        expect(create).toHaveBeenCalledWith({
            width: 48,
            height: 24,
            autoGarbageCollect: false,
        });

        TextureUtils.destroyTexture(lease.texture);
    });

    it('TextureUtils.createRenderTexture does the same for one-off targets', () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const texture = TextureUtils.createRenderTexture(12, 34);

        expect(create).toHaveBeenCalledWith({
            width: 12,
            height: 34,
            autoGarbageCollect: false,
        });

        TextureUtils.destroyTexture(texture);
    });

    // TexturePool is the imager's (and every pre-stage avatar render's) backend through
    // DirectAvatarRasterHost, and a pooled target idles between leases by design — the
    // exact population pixi's GC unloads. The pool owns the release path itself, so the
    // GC must never take one out from under it. Size chosen not to collide with any
    // other case's pool bucket.
    it('TexturePool does the same for its pooled imager targets', () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const texture = TexturePool.createRenderTexture(37, 41);

        expect(create).toHaveBeenCalledWith({
            width: 37,
            height: 41,
            autoGarbageCollect: false,
        });

        TextureUtils.destroyTexture(texture);
    });
});
