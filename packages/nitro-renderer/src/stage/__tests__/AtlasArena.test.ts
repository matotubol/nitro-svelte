import type {
    BatchableQuadElement,
    Geometry,
    InstructionSet,
    Shader,
    Texture,
} from 'pixi.js';
import { Batcher, Texture as PixiTexture, TextureSource } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { isAtlasSlotTexture } from '../../utils/AtlasSlotBrand';
import { TextureDeathAudit } from '../../utils/TextureDeathAudit';
import { TextureUtils } from '../../utils/TextureUtils';
import type { AtlasPageFactory } from '../gpu/AtlasArena';
import { AtlasArena } from '../gpu/AtlasArena';
import { ReclaimQueue } from '../gpu/ReclaimQueue';
import type { TextureLease } from '../gpu/TextureLease';

// mirrors GpuService.flushFrame: the atlas's idle page sweep runs INSIDE the reclaim
// phase and queues its destroys, exactly as TextureArena.evictIdle does
const flushFrame = (arena: AtlasArena, reclaim: ReclaimQueue) => {
    arena.evictIdlePages();
    reclaim.flush();
};

// Real pixi Textures over a real (never uploaded) TextureSource: everything the atlas
// touches — frames, uvs, the source's 'resize' emitter, destroy(false) — is genuine.
// Only the page's RenderTexture + one-time GPU clear is stubbed, since that needs a
// device.
const IDLE_MS = 10000;

const createArena = () => {
    const reclaim = new ReclaimQueue();
    const pages: Texture[] = [];
    // injected clock, so the idle page window is deterministic — same shape as
    // TextureArena's tests
    let clock = 0;
    const createPage: AtlasPageFactory = size => {
        const page = new PixiTexture({
            source: new TextureSource({ width: size, height: size }),
        });

        pages.push(page);

        return page;
    };
    const arena = new AtlasArena(reclaim, { createPage }, IDLE_MS, () => clock);

    return {
        arena,
        reclaim,
        pages,
        advance: (ms: number) => {
            clock += ms;
        },
    };
};

// released cells re-enter the free list only on the SECOND flush (ReclaimQueue is
// double-buffered), matching TextureArena's deferral
const settleReclaim = (arena: AtlasArena, reclaim: ReclaimQueue) => {
    flushFrame(arena, reclaim);
    flushFrame(arena, reclaim);
};

const frameOf = (texture: Texture) => ({
    x: texture.frame.x,
    y: texture.frame.y,
    width: texture.frame.width,
    height: texture.frame.height,
});

describe('AtlasArena', () => {
    afterEach(() => vi.restoreAllMocks());

    it('carves each canonical class into gutter-inset cells of its own size', () => {
        const { arena, pages } = createArena();

        const first = arena.lease(90, 130);
        const second = arena.lease(90, 130);

        expect(first).toBeDefined();
        expect(second).toBeDefined();

        // 2048 / (90 + 4) = 21 columns, 2048 / (130 + 4) = 15 rows => 315 slots/page
        expect(arena.stats.slotsFree).toBe(313);
        expect(arena.classStats().find(entry => entry.key === '90x130')).toEqual({
            key: '90x130',
            free: 313,
            used: 2,
            size: 315,
        });

        // cell 0 and cell 1 sit side by side, each inset by the 2 px gutter
        expect(frameOf(first!.texture)).toEqual({ x: 2, y: 2, width: 90, height: 130 });
        expect(frameOf(second!.texture)).toEqual({
            x: 96,
            y: 2,
            width: 90,
            height: 130,
        });

        // one page for the class, and both slots are views onto its single source
        expect(pages.length).toBe(1);
        expect(first!.texture.source).toBe(pages[0].source);
        expect(second!.texture.source).toBe(pages[0].source);

        // the frame is passed through the constructor, so noFrame stays false and a
        // source update can never reset a slot to the whole page
        expect(first!.texture.noFrame).toBe(false);
    });

    it('serves exactly the seven canonical avatar sizes and refuses everything else', () => {
        const { arena } = createArena();

        const canonical = [
            [90, 130],
            [128, 80],
            [192, 120],
            [45, 72],
            [64, 50],
            [96, 70],
            [64, 70],
        ] as const;

        for (const [width, height] of canonical) {
            expect(arena.lease(width, height)).toBeDefined();
        }

        // one live frame of each class costs SEVEN pages, i.e. 112 MiB for 7 avatars —
        // the true cost model, and the reason MAX_PAGES = 10 only survives because
        // idle fully-free pages come back (see the reclaim cases below)
        expect(arena.stats.pages).toBe(canonical.length);
        expect(arena.stats.spillsAtCap).toBe(0);
        expect(arena.stats.spillsNoDevice).toBe(0);

        // a size no avatar geometry declares is not an atlas class. It is refused, but
        // it is NOT a spill: resampled body parts and extract-sized bounds ask for
        // non-canonical rects continuously, so counting them would give the counters a
        // permanent slope and destroy the step-8 acceptance signal.
        for (let i = 0; i < 100; i++) expect(arena.lease(91, 130)).toBeUndefined();

        expect(arena.stats.spillsAtCap).toBe(0);
        expect(arena.stats.spillsNoDevice).toBe(0);
        expect(arena.stats.pages).toBe(canonical.length);
    });

    it('spills instead of throwing when no device is live to mint a page', () => {
        const reclaim = new ReclaimQueue();
        let device = false;
        // stands in for the default factory's `if (!GetRenderer()) return undefined` —
        // production reaches TextureUtils.writeToTexture -> RequireRenderer there, which
        // throws for the whole window after a failed restart
        const arena = new AtlasArena(reclaim, {
            createPage: size =>
                device
                    ? new PixiTexture({
                          source: new TextureSource({ width: size, height: size }),
                      })
                    : undefined,
        });

        // the caller's `atlas.lease(w, h) ?? arena.lease(w, h)` must stay total here:
        // `??` cannot catch a throw, and this path is every socket-driven avatar
        // repaint during a device restart
        expect(() => arena.lease(90, 130)).not.toThrow();
        expect(arena.lease(90, 130)).toBeUndefined();
        // counted as the transient cause, never as a page-budget breach — a device
        // restart must not read as the atlas being full
        expect(arena.stats.spillsNoDevice).toBe(2);
        expect(arena.stats.spillsAtCap).toBe(0);
        expect(arena.stats.pages).toBe(0);

        // nothing was left half-built: the cell cursor never moved, so the first lease
        // after the device comes back gets cell 0 of a fresh page
        device = true;

        const lease = arena.lease(90, 130);

        expect(frameOf(lease!.texture)).toEqual({ x: 2, y: 2, width: 90, height: 130 });
        expect(arena.stats.pages).toBe(1);
        expect(arena.stats.slotsLive).toBe(1);
    });

    it('free-list reuse: the cell returns one flush after the reclaim queue drains it', () => {
        const { arena, reclaim } = createArena();

        const first = arena.lease(90, 130)!;
        const texture = first.texture;
        const cell = frameOf(texture);

        first.release();

        // same frame: the cell must never be repainted under a sprite that displayed
        // it, and one flush later the double-buffered reclaim has still not run it
        expect(frameOf(arena.lease(90, 130)!.texture)).not.toEqual(cell);

        flushFrame(arena, reclaim);

        const early = arena.lease(90, 130)!;

        expect(frameOf(early.texture)).not.toEqual(cell);

        early.release();
        settleReclaim(arena, reclaim);

        // both cells are back; LIFO hands out the most recently freed one first
        const reused = arena.lease(90, 130)!;

        expect(frameOf(reused.texture)).toEqual(frameOf(early.texture));
        expect(reused.texture).not.toBe(early.texture);

        const alsoReused = arena.lease(90, 130)!;

        expect(frameOf(alsoReused.texture)).toEqual(cell);

        // the outgoing slot Textures are destroyed (shallow) — the page is untouched
        expect(texture.destroyed).toBe(true);
        expect(texture.source.destroyed).toBe(false);
    });

    it('slot release does not grow the immortal page source listener list', () => {
        const { arena, reclaim, pages } = createArena();

        const warmup = arena.lease(90, 130)!;

        warmup.release();
        settleReclaim(arena, reclaim);

        const source = pages[0].source;
        const baseline = source.listenerCount('resize');

        for (let i = 0; i < 50; i++) {
            const lease = arena.lease(90, 130)!;

            lease.release();
            settleReclaim(arena, reclaim);
        }

        // every minted slot attaches a 'resize' listener to a source that never dies;
        // destroy(false) on release is the only thing that detaches it
        expect(source.listenerCount('resize')).toBe(baseline);
    });

    it('stops at the global page cap and spills instead of growing', () => {
        const { arena } = createArena();

        // one page per class first: 7 of the 10 pages are now spoken for
        for (const [width, height] of [
            [90, 130],
            [128, 80],
            [192, 120],
            [45, 72],
            [64, 50],
            [96, 70],
            [64, 70],
        ] as const) {
            expect(arena.lease(width, height)).toBeDefined();
        }

        expect(arena.stats.pages).toBe(7);

        // 2048 / 196 = 10 columns, 2048 / 124 = 16 rows => 160 slots per 192x120 page;
        // three more pages take the global count to the cap
        let leases = 1;

        while (arena.lease(192, 120)) leases++;

        expect(leases).toBe(4 * 160);
        expect(arena.stats.pages).toBe(10);
        expect(arena.stats.bytes).toBe(10 * 2048 * 2048 * 4);
        expect(arena.stats.slotsLive).toBe(leases + 6);

        // at cap with an empty free list the caller is told to spill, not starved
        expect(arena.lease(192, 120)).toBeUndefined();
        expect(arena.stats.spillsAtCap).toBe(2);
        expect(arena.stats.spillsNoDevice).toBe(0);

        // a class with room left is unaffected by another class exhausting the cap
        expect(arena.lease(90, 130)).toBeDefined();
    });

    // The failure V8 names, which the cap case above never reaches: the loser at the
    // cap is whichever class arrives LAST, because the global test is only consulted
    // after a class exhausts its OWN pages. A class holding zero pages is refused while
    // global occupancy sits near 1% — deterministically the rarest pose (swim, snowwar,
    // lay), whose spill is also the most visible one.
    it('starves the class that arrives last, and says so under the right counter', () => {
        const { arena } = createArena();

        // six classes, six pages — every class EXCEPT 64x70 (swim, small zoom only)
        for (const [width, height] of [
            [90, 130],
            [128, 80],
            [192, 120],
            [45, 72],
            [64, 50],
            [96, 70],
        ] as const) {
            expect(arena.lease(width, height)).toBeDefined();
        }

        // 192x120 grows to the global cap
        while (arena.stats.pages < 10 && arena.lease(192, 120));

        expect(arena.stats.pages).toBe(10);

        // 64x70 has never had a page, and now never can
        expect(arena.lease(64, 70)).toBeUndefined();
        expect(arena.stats.spillsAtCap).toBe(1);
        expect(arena.stats.spillsNoDevice).toBe(0);

        // the global free count cannot see this at all — those free cells belong to
        // classes that are not asking. Per-class occupancy is the only instrument that
        // answers "which class is starving", which is why classStats is on the overlay.
        expect(arena.stats.slotsFree).toBeGreaterThan(1000);
        expect(arena.classStats().find(entry => entry.key === '64x70')).toEqual({
            key: '64x70',
            free: 0,
            used: 0,
            size: 0,
        });
    });

    it('invalidateAll retires every view onto a dead page, not just the arena refs', () => {
        const { arena, reclaim, pages } = createArena();
        const destroyTexture = vi.spyOn(TextureUtils, 'destroyTexture');

        const held = arena.lease(90, 130)!;
        const mate = arena.lease(90, 130)!;
        const slot = held.texture;
        const source = pages[0].source;

        expect(arena.stats.pages).toBe(1);
        expect(source.listenerCount('resize')).toBeGreaterThan(0);

        arena.invalidateAll();

        expect(held.alive).toBe(false);

        // Dropping the arena's own references is NOT sufficient, and this is the whole
        // of the method. `handleFinalRelease` returns early for a stale generation, so
        // an outstanding slot is never destroy(false)ed; a sprite still holding one —
        // FurnitureMannequinVisualization parks a composed frame in a furniture sprite
        // record that re-fetches only on a model/animation change — keeps `_source` on
        // this 2048² page, and pixi checks `destroyed` NOWHERE on the bind path. The
        // next device would upload a fresh 16 MiB page nothing references, `stats.bytes`
        // cannot see, `destroyTexture` refuses and pixi's GC never unloads.
        expect(slot.destroyed).toBe(true);
        expect(mate.texture.destroyed).toBe(true);
        expect(pages[0].destroyed).toBe(true);

        // shrunk, not destroyed: destroy(true) nulls `_source`, and `Batcher.break`
        // reads `texture._source.uid` unconditionally, so a stale sprite would throw on
        // the first frame after every restart instead of merely leaking
        expect(source.destroyed).toBe(false);
        expect(source.width).toBe(1);
        expect(source.height).toBe(1);

        // every view detached, so the orphan dies with its last holder rather than
        // being retained by its own emitter
        expect(source.listenerCount('resize')).toBe(0);

        // still not one GPU destroy, through either route: the dead device's objects
        // are already gone, and its cached batch groups are BatchGroupCacheControl's
        // job wholesale one step later in GpuService.restart
        expect(destroyTexture).not.toHaveBeenCalled();

        expect(arena.stats).toEqual({
            pages: 0,
            slotsLive: 0,
            slotsFree: 0,
            spillsAtCap: 0,
            spillsNoDevice: 0,
            pagesReclaimed: 0,
            bytes: 0,
        });

        // releasing a stale-generation lease neither re-lists its cell nor touches the
        // page again: the retire above is the whole of that slot's death
        held.release();
        settleReclaim(arena, reclaim);

        expect(destroyTexture).not.toHaveBeenCalled();
        expect(source.destroyed).toBe(false);

        const fresh = arena.lease(90, 130)!;

        expect(pages.length).toBe(2);
        expect(fresh.texture.source).toBe(pages[1].source);
        expect(fresh.texture.source).not.toBe(slot.source);
        expect(arena.stats.slotsLive).toBe(1);
    });

    it('a stale-generation release cannot touch the live epoch that replaced it', () => {
        const { arena, reclaim, pages } = createArena();
        const stale = arena.lease(90, 130)!;

        arena.invalidateAll();

        // Re-lease BEFORE releasing the stale handle. The case above releases while
        // `klass.pages` is still empty, so `if (!page) return` absorbs it and the
        // generation checks are never the thing under test — both copies could be
        // deleted and it would still pass. Here the class HAS a page again, so only
        // the generation check keeps the dead epoch off the live epoch's books.
        const live = arena.lease(90, 130)!;
        const mate = arena.lease(90, 130)!;
        const liveCell = { x: live.texture.frame.x, y: live.texture.frame.y };

        expect(arena.stats.slotsLive).toBe(2);

        stale.release();
        settleReclaim(arena, reclaim);

        expect(arena.stats.slotsLive).toBe(2);

        // and the dead cell id must not have joined the NEW page's free list: the next
        // lease would hand back the cell `live` is still composing into, and two avatars
        // would render into one 90x130 frame with no error on either backend
        const next = arena.lease(90, 130)!;

        expect({ x: next.texture.frame.x, y: next.texture.frame.y }).not.toEqual(
            liveCell,
        );
        expect(next.texture.source).toBe(pages[1].source);
        expect(arena.stats.slotsLive).toBe(3);

        live.release();
        mate.release();
        next.release();
        settleReclaim(arena, reclaim);
    });
    it('brands slot textures so they are identifiable and cannot be destroyed loose', () => {
        const { arena, pages } = createArena();

        const lease = arena.lease(90, 130)!;

        expect(isAtlasSlotTexture(lease.texture)).toBe(true);
        expect(isAtlasSlotTexture(pages[0])).toBe(false);
        expect(isAtlasSlotTexture(undefined)).toBe(false);
        expect(
            isAtlasSlotTexture(
                new PixiTexture({ source: new TextureSource({ width: 8, height: 8 }) }),
            ),
        ).toBe(false);

        // a stray destroyTexture on a slot would take the whole page and every other
        // live avatar frame on it — it is refused instead
        TextureUtils.destroyTexture(lease.texture);

        expect(lease.texture.destroyed).toBe(false);
        expect(pages[0].source.destroyed).toBe(false);
        expect(lease.alive).toBe(true);
    });

    // C7: slot deaths become the most frequent texture death in the process, and they
    // deliberately bypass TextureUtils.destroyTexture — so without a path of their own
    // the ring NitroStage dumps on a validation error holds none of the dominant
    // population. Feeding them through `record` would be worse than nothing: 64 of them
    // wrap the ring in a fraction of a second and erase every real death first.
    it('aggregates slot deaths per page source instead of flooding the death ring', () => {
        const { arena, reclaim, pages } = createArena();
        const victim = new PixiTexture({
            source: new TextureSource({ width: 8, height: 8 }),
        });
        const victimUid = victim.source.uid;

        TextureUtils.destroyTexture(victim);

        // 100 releases of one cell: 1.5 ring-fulls at RING_SIZE = 64
        for (let i = 0; i < 100; i++) {
            const lease = arena.lease(90, 130)!;

            lease.release();
            settleReclaim(arena, reclaim);
        }

        const dump = TextureDeathAudit.dump();
        const slotLine = dump
            .split('\n---\n')
            .find(line => line.startsWith(`atlas slots srcUid=${pages[0].source.uid}`));

        // the dominant population is visible, as ONE line naming its page...
        expect(slotLine).toContain('count=100');
        // ...and the real death that preceded it is still in the ring
        expect(dump).toContain(`srcUid=${victimUid}`);
    });
});

/**
 * Idle page reclaim — what makes MAX_PAGES a bound on the WORKING SET rather than on
 * the sum over the device epoch. Without it the cap is compared against an unbounded
 * quantity: every class ever touched, forever, since `invalidateAll` (a device
 * restart) is the only other path that drops a page.
 */
describe('AtlasArena idle page reclaim', () => {
    const canonical = [
        [90, 130],
        [128, 80],
        [192, 120],
        [45, 72],
        [64, 50],
        [96, 70],
        [64, 70],
    ] as const;

    it('destroys a fully free page after the idle window, and only then', () => {
        const { arena, reclaim, pages, advance } = createArena();
        const leases = canonical.map(([width, height]) => arena.lease(width, height)!);

        expect(arena.stats.pages).toBe(7);
        expect(pages.length).toBe(7);

        for (const lease of leases) lease.release();

        settleReclaim(arena, reclaim);

        // the cells are back but the pages are not: the window has not elapsed
        expect(arena.stats.pages).toBe(7);
        expect(arena.stats.slotsLive).toBe(0);
        expect(arena.stats.pagesReclaimed).toBe(0);

        advance(IDLE_MS);
        flushFrame(arena, reclaim);

        // counters drop at the sweep; the destroy is queued and lands one flush later,
        // exactly like every other destroy here
        expect(arena.stats.pages).toBe(0);
        expect(arena.stats.bytes).toBe(0);
        expect(arena.stats.slotsFree).toBe(0);
        expect(arena.stats.pagesReclaimed).toBe(7);
        expect(pages.every(page => page.destroyed)).toBe(false);

        flushFrame(arena, reclaim);

        expect(pages.every(page => page.destroyed)).toBe(true);

        // and the class table is empty rather than merely idle
        expect(arena.classStats().every(entry => entry.size === 0)).toBe(true);
    });

    it('never reclaims a page that still holds one live cell', () => {
        const { arena, reclaim, pages, advance } = createArena();

        const held = arena.lease(90, 130)!;
        const released = arena.lease(90, 130)!;

        released.release();
        settleReclaim(arena, reclaim);

        advance(IDLE_MS * 10);
        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        expect(arena.stats.pages).toBe(1);
        expect(arena.stats.pagesReclaimed).toBe(0);
        expect(pages[0].destroyed).toBe(false);
        expect(held.alive).toBe(true);
    });

    it('re-leasing inside the window keeps the page, and mints nothing', () => {
        const { arena, reclaim, pages, advance } = createArena();

        arena.lease(90, 130)!.release();
        settleReclaim(arena, reclaim);

        // most of the window elapses, then the class is used again
        advance(IDLE_MS - 1);
        flushFrame(arena, reclaim);

        const revived = arena.lease(90, 130)!;

        advance(IDLE_MS);
        flushFrame(arena, reclaim);
        flushFrame(arena, reclaim);

        // one page, minted once and never re-minted: a 16.78 MB page must not churn on
        // a zoom wobble, which is why this window is 10 s and not TextureArena's 3 s
        expect(pages.length).toBe(1);
        expect(pages[0].destroyed).toBe(false);
        expect(arena.stats.pages).toBe(1);
        expect(arena.stats.pagesReclaimed).toBe(0);
        expect(revived.texture.source).toBe(pages[0].source);
    });

    // The V8 ratchet, end to end. Room zoom is a one-click UI action that swaps the
    // whole canvas family (large 90x130/128x80/192x120 <-> small 45x72/64x50/96x70/
    // 64x70), so the abandoned family's cells are released while the new family's pages
    // are minted. Without reclaim the abandoned pages are held for the device epoch and
    // the next class to need one is refused forever. WITH reclaim the transition must
    // not spill either: an emptied page is budget the arena already holds, so waiting
    // out a 10 s idle window for it would be the eviction policy — not real demand —
    // deciding that a lease degrades.
    it('gives the pages of an abandoned canvas family back after a zoom cycle', () => {
        const { arena, reclaim, advance } = createArena();
        const large: TextureLease[] = [];

        // large zoom: six pages of 90x130 (315 cells each), the step-7 working set
        while (arena.classStats().find(entry => entry.key === '90x130')!.size < 6 * 315)
            large.push(arena.lease(90, 130)!);

        expect(arena.stats.pages).toBe(6);

        // zoom out: the abandoned family's frames are released and the small classes
        // allocate against what is left of the cap
        for (const lease of large) lease.release();

        settleReclaim(arena, reclaim);

        const small = [
            arena.lease(45, 72)!,
            arena.lease(64, 50)!,
            arena.lease(96, 70)!,
            arena.lease(64, 70)!,
        ];

        expect(arena.stats.pages).toBe(10);
        expect(arena.stats.pagesReclaimed).toBe(0);

        // At the cap, with 90x130 holding six pages of nothing — the state where an
        // eighth class could never obtain a page again. The mint takes one of those six
        // back on the spot instead: the idle window has not elapsed and must not be the
        // reason a lease spills.
        const snowwars = arena.lease(192, 120);

        expect(snowwars).toBeDefined();
        expect(arena.stats.spillsAtCap).toBe(0);
        expect(arena.stats.pages).toBe(10);
        expect(arena.stats.pagesReclaimed).toBe(1);
        expect(arena.classStats().find(entry => entry.key === '90x130')!.size).toBe(
            5 * 315,
        );

        // the rest of the abandoned family follows unhurried, through the sweep
        advance(IDLE_MS);
        flushFrame(arena, reclaim);

        expect(arena.stats.pages).toBe(5);
        expect(arena.stats.pagesReclaimed).toBe(6);

        // and the budget is genuinely back: the large family can grow again on the way
        // in, which is the whole point — the bound is instantaneous, not cumulative
        expect(arena.lease(90, 130)).toBeDefined();
        expect(arena.stats.spillsAtCap).toBe(0);

        for (const lease of small) expect(lease.alive).toBe(true);
        expect(snowwars!.alive).toBe(true);
    });

    // The other half of the same rule, and the one that keeps `spillsAtCap` honest: a
    // page holding even one live cell is NOT available to a starving class, so the
    // counter reports real simultaneous demand rather than the reclaim's reach.
    it('spills at the cap only when every page holds a live cell', () => {
        const { arena, reclaim, advance } = createArena();
        const held: TextureLease[] = [];

        for (const [width, height] of [
            [90, 130],
            [128, 80],
            [192, 120],
            [45, 72],
            [64, 50],
            [96, 70],
        ] as const)
            held.push(arena.lease(width, height)!);

        while (arena.stats.pages < 10) held.push(arena.lease(192, 120)!);

        // ten pages, every one of them holding at least one live cell: nothing to
        // reclaim, at the cap, and the class that arrives last is refused
        expect(arena.lease(64, 70)).toBeUndefined();
        expect(arena.stats.spillsAtCap).toBe(1);
        expect(arena.stats.pagesReclaimed).toBe(0);

        // not even an elapsed idle window changes that — `live > 0` is the gate on both
        // reclaim paths, which is what makes a spill here mean over-demand
        advance(IDLE_MS * 10);
        flushFrame(arena, reclaim);

        expect(arena.stats.pages).toBe(10);
        expect(arena.stats.pagesReclaimed).toBe(0);
        expect(arena.lease(64, 70)).toBeUndefined();
        expect(arena.stats.spillsAtCap).toBe(2);

        // release one page's worth of cells and the same lease succeeds, by the mint
        // path rather than the sweep: the window is untouched since the last advance
        for (const lease of held.splice(6)) lease.release();

        settleReclaim(arena, reclaim);

        expect(arena.lease(64, 70)).toBeDefined();
        expect(arena.stats.spillsAtCap).toBe(2);
        expect(arena.stats.pagesReclaimed).toBe(1);
    });

    // C6: the two occupancy numbers on the overlay used to disagree by the in-flight
    // count for one to two frames, permanently, at ~288 composes/s — on the instrument
    // step 8 reads for acceptance. They are now the same counter.
    it('keeps the roll-up and the per-class stats coherent through the in-flight window', () => {
        const { arena, reclaim } = createArena();
        const leases = [
            arena.lease(90, 130)!,
            arena.lease(90, 130)!,
            arena.lease(90, 130)!,
        ];
        const coherent = () => {
            const stats = arena.stats;
            const klass = arena.classStats().find(entry => entry.key === '90x130')!;

            expect(stats.slotsLive + stats.slotsFree).toBe(klass.size);
            expect(klass.used).toBe(stats.slotsLive);
            expect(klass.free + klass.used).toBe(klass.size);
        };

        coherent();

        leases[0].release();
        leases[1].release();

        // released, not yet reclaimed: the cell is still HELD, and both numbers say so
        coherent();
        expect(arena.stats.slotsLive).toBe(3);

        flushFrame(arena, reclaim);
        coherent();

        settleReclaim(arena, reclaim);
        coherent();
        expect(arena.stats.slotsLive).toBe(1);
    });
});

// C8: the refusal's log is a diagnostic, and every other diagnostic in that call is
// dev-gated. Ungated it fires once per attempt, unrated, on a path hit per frame in the
// case it guards. Both directions are asserted, because a mutation in either one is
// invisible to a single-build test.
describe('the atlas-slot destroy refusal log', () => {
    afterEach(() => {
        vi.doUnmock('../../utils/IsDev');
        vi.resetModules();
        vi.restoreAllMocks();
    });

    const refuseWith = async (isDev: boolean) => {
        vi.resetModules();
        vi.doMock('../../utils/IsDev', () => ({ IS_DEV: isDev }));

        // the whole graph fresh — arena, brand, TextureUtils and the logger the refusal
        // actually calls all have to be the same instances
        const [
            { AtlasArena: Arena },
            { ReclaimQueue: Queue },
            { TextureUtils: Utils },
            { NitroLogger: Logger },
        ] = await Promise.all([
            import('../gpu/AtlasArena'),
            import('../gpu/ReclaimQueue'),
            import('../../utils/TextureUtils'),
            import('@nitrodevco/nitro-api'),
        ]);
        const createPage: AtlasPageFactory = size =>
            new PixiTexture({
                source: new TextureSource({ width: size, height: size }),
            });
        const slot = new Arena(new Queue(), { createPage }).lease(90, 130)!.texture;
        const error = vi.spyOn(Logger, 'error').mockImplementation(() => undefined);

        Utils.destroyTexture(slot);

        return { destroyed: slot.destroyed, errors: error.mock.calls.length };
    };

    it('names the refused slot in dev', async () => {
        expect(await refuseWith(true)).toEqual({ destroyed: false, errors: 1 });
    });

    it('stays silent in production — the refusal itself is what protects the page', async () => {
        expect(await refuseWith(false)).toEqual({ destroyed: false, errors: 0 });
    });
});

// The premise the whole arena rests on: pixi's batcher keys texture identity by
// TextureSource, never by Texture. If a pixi upgrade ever changed that, the atlas
// would silently stop collapsing anything, so this asserts it directly rather than
// through a behavioural proxy.
class ProbeBatcher extends Batcher {
    public name = 'atlas-probe';
    public geometry = null as unknown as Geometry;
    public shader = null as unknown as Shader;
    protected vertexSize = 6;

    public packAttributes(): void {
        // the assertions read textureBatch, not the vertex stream
    }

    public packQuadAttributes(): void {
        // the assertions read textureBatch, not the vertex stream
    }
}

const probeElement = (texture: Texture) =>
    ({
        texture,
        blendMode: 'normal',
        topology: 'triangle-list',
        packAsQuad: true,
        indexSize: 6,
        attributeSize: 4,
        roundPixels: 0,
        color: 0xffffffff,
    }) as unknown as BatchableQuadElement;

const batchTextures = (textures: Texture[]) => {
    const batcher = new ProbeBatcher({ maxTextures: 16 });
    const instructionSet = { add: () => undefined } as unknown as InstructionSet;

    batcher.begin();

    for (const texture of textures) batcher.add(probeElement(texture));

    batcher.break(instructionSet);

    return batcher.batches[0].textures;
};

describe('AtlasArena batch premise', () => {
    it('many slots on one page collapse to a single batch texture slot', () => {
        const { arena } = createArena();
        const slots: Texture[] = [];

        for (let i = 0; i < 32; i++) slots.push(arena.lease(90, 130)!.texture);

        // 32 distinct Textures, 32 distinct uids, one shared source
        expect(new Set(slots.map(texture => texture.uid)).size).toBe(32);

        const textureBatch = batchTextures(slots);
        const ids = Object.entries(textureBatch.ids).filter(
            ([, value]) => value !== null,
        );

        expect(textureBatch.count).toBe(1);
        expect(ids).toEqual([[String(slots[0].source.uid), 0]]);
    });

    it('two distinct sources still claim two slots, so the pin cannot pass trivially', () => {
        const { arena } = createArena();

        const slot = arena.lease(90, 130)!.texture;
        const other = new PixiTexture({
            source: new TextureSource({ width: 16, height: 16 }),
        });

        const textureBatch = batchTextures([slot, other, slot]);

        expect(textureBatch.count).toBe(2);
    });
});
