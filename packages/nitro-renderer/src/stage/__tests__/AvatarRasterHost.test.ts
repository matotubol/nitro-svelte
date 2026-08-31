import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Renderer, Texture } from 'pixi.js';
import {
    autoDetectRenderer,
    Container,
    RenderTexture,
    Sprite,
    Texture as PixiTexture,
    TextureSource,
} from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DirectAvatarRasterHost } from '../../avatar/host/DirectAvatarRasterHost';
import { GetRenderer, PrepareRenderer, ReleaseRenderer } from '../../utils/GetRenderer';
import { SubmitTally } from '../../utils/SubmitTally';
import { TextureUtils } from '../../utils/TextureUtils';
import { StageAvatarRasterHost } from '../adapters/StageAvatarRasterHost';
import type { AtlasPageFactory } from '../gpu/AtlasArena';
import { AtlasArena } from '../gpu/AtlasArena';
import { GpuService } from '../gpu/GpuService';
import { ReclaimQueue } from '../gpu/ReclaimQueue';

// only pixi's renderer FACTORY is replaced; everything else (RenderTexture, Container,
// the real GetRenderer module) runs for real, because the end-to-end atlas case below
// needs the production page factory — which reads the module renderer slot — to run.
vi.mock('pixi.js', async importOriginal => ({
    ...(await importOriginal<typeof import('pixi.js')>()),
    autoDetectRenderer: vi.fn(),
}));

const autoDetect = vi.mocked(autoDetectRenderer);

// headless GpuService: arena leases are real RenderTextures, no renderer needed
const setup = () => {
    const gpu = new GpuService();
    const host = new StageAvatarRasterHost(gpu);

    return { gpu, host };
};

// Real branded slot Textures, all from ONE arena and therefore one page: N frames
// over a single shared TextureSource. The brand lives in an AtlasArena module
// WeakSet, so a standalone arena's slot is recognised by GpuService.isAtlasSlot
// exactly as a page minted inside the service would be — which is the point: the
// host's slot branch is selected by the same predicate production uses, not by a stub.
// Sharing the source is what makes the self-sample case expressible at all.
const leaseSiblingSlots = (count: number): Texture[] => {
    const createPage: AtlasPageFactory = size =>
        new PixiTexture({ source: new TextureSource({ width: size, height: size }) });
    const arena = new AtlasArena(new ReclaimQueue(), { createPage });

    return Array.from({ length: count }, () => arena.lease(90, 130)!.texture);
};

const leaseSlot = (): Texture => leaseSiblingSlots(1)[0];

/**
 * `SubmitTally` is the soak's submit-rate signal, and every one of its owners has to
 * note AFTER it has a device, never before. `StageAvatarRasterHost.render` already
 * did (guard, then note); `TextureUtils.writeToTexture` and
 * `DirectAvatarRasterHost.render` noted above a THROWING accessor, so a sick
 * generation inflated `submits` with nothing drawn. `AtlasArena`'s page clear made
 * that reachable rather than theoretical: it calls `writeToTexture` inside a `try`
 * and swallows the throw, once per mint attempt.
 *
 * This describe runs first in the file deliberately — it needs the module renderer
 * slot empty, which is the state every headless/imager path and every failed restart
 * leaves behind, and the precondition is asserted rather than assumed.
 */
describe('submit tally is never noted above the renderer accessor', () => {
    it('an unavailable renderer throws without counting a submit', () => {
        expect(GetRenderer()).toBeUndefined();

        const before = SubmitTally.count();
        const container = new Container();
        const direct = new DirectAvatarRasterHost();

        expect(() => direct.render(container, PixiTexture.WHITE)).toThrow(
            'renderer unavailable',
        );
        expect(SubmitTally.count()).toBe(before);

        expect(() => TextureUtils.writeToTexture(container, PixiTexture.WHITE)).toThrow(
            'renderer unavailable',
        );
        expect(SubmitTally.count()).toBe(before);
    });
});

describe('StageAvatarRasterHost', () => {
    afterEach(() => vi.restoreAllMocks());

    it('lease draws from the arena and counts in gpu stats', () => {
        const { gpu, host } = setup();
        const handle = host.leaseFrame(64, 32);

        expect(handle.texture.width).toBe(64);
        expect(handle.texture.height).toBe(32);
        expect(handle.alive).toBe(true);
        expect(gpu.stats.leases).toBe(1);

        handle.release();

        expect(gpu.stats.leases).toBe(0);
    });

    it('a released texture is never reissued in the frame it was released', () => {
        const { gpu, host } = setup();
        const first = host.leaseFrame(64, 64);
        const texture = first.texture;

        first.release();

        // same frame: no reuse — a fresh lease must get a different texture
        expect(host.leaseFrame(64, 64).texture).not.toBe(texture);

        // one flush: release is double-buffered, still no reuse
        gpu.flushFrame();
        expect(host.leaseFrame(64, 64).texture).not.toBe(texture);

        // second flush: the texture finally re-enters the free list
        gpu.flushFrame();
        expect(host.leaseFrame(64, 64).texture).toBe(texture);
    });

    it('retain keeps a handle alive across one release', () => {
        const { gpu, host } = setup();
        const handle = host.leaseFrame(32, 32);

        handle.retain();
        handle.release();

        expect(handle.alive).toBe(true);
        expect(gpu.stats.leases).toBe(1);

        handle.release();

        expect(gpu.stats.leases).toBe(0);
    });

    it('reclaimTree defers destruction to the reclaim flush', () => {
        const { gpu, host } = setup();
        const destroy = vi.fn();
        const tree = { destroy } as unknown as Container;

        host.reclaimTree(tree);

        // eviction moment: nothing dies synchronously (mid-frame safety)
        expect(destroy).not.toHaveBeenCalled();

        gpu.flushFrame();
        expect(destroy).not.toHaveBeenCalled();

        gpu.flushFrame();
        expect(destroy).toHaveBeenCalledWith({ children: true });
    });

    it('render is a no-op headless and a clearing render with a renderer', () => {
        const { gpu, host } = setup();
        const handle = host.leaseFrame(16, 16);
        const container = new Container();

        // no renderer: must not throw, lease lifetimes still hold
        host.render(container, handle.texture);

        const render = vi.fn();

        gpu.init({ render } as unknown as Renderer);
        host.render(container, handle.texture);

        expect(render).toHaveBeenCalledTimes(1);

        const call = render.mock.calls[0][0] as {
            container: Container;
            target: Texture;
            clear: boolean;
        };

        expect(call.target).toBe(handle.texture);
        expect(call.clear).toBe(true);
        expect(call.container).not.toBe(container);
    });

    it('leaseAvatarTarget spills to the arena when no device can mint a page', () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const { gpu, host } = setup();
        // 90x130 IS an atlas class, but createPageTexture needs a live renderer, so the
        // headless path must degrade to an arena texture rather than throw or return
        // nothing — this is also the whole device-restart window in production
        const handle = host.leaseFrame(90, 130);

        expect(handle.texture.width).toBe(90);
        expect(handle.texture.height).toBe(130);
        expect(gpu.isAtlasSlot(handle.texture)).toBe(false);
        expect(gpu.atlasStats.spillsNoDevice).toBe(1);
        expect(gpu.atlasStats.spillsAtCap).toBe(0);
        expect(gpu.atlasStats.pages).toBe(0);

        // and the page was never even ATTEMPTED. Without the factory's device check the
        // clear would still throw into its catch and the spill would look identical
        // from the outside — while a sick device minted and destroyed a 16.78 MB
        // RenderTexture on every canonical lease, at compose rate, for as long as it
        // stayed sick. The 90x130 arena target below it is the only create allowed here.
        expect(create.mock.calls.map(call => call[0]?.width)).toEqual([90]);
    });
});

// The slot render is the one piece of step 6 that cannot be inferred from the arena's
// behaviour: a slot shares its page with ~314 other live avatar frames, so the clear
// has to become a drawn quad. Getting this wrong wipes the page, silently.
describe('StageAvatarRasterHost slot render', () => {
    it('erases exactly the slot with a quad and never clears the page', () => {
        const { gpu, host } = setup();
        const slot = leaseSlot();
        const container = new Container();
        const seen: { root: Container; children: Container[]; clear: unknown }[] = [];
        const render = vi.fn(
            (options: { container: Container; target: Texture; clear: unknown }) => {
                // the wrapper is emptied after the call; snapshot it during
                seen.push({
                    root: options.container,
                    children: [...options.container.children],
                    clear: options.clear,
                });
            },
        );

        gpu.init({ render } as unknown as Renderer);

        expect(gpu.isAtlasSlot(slot)).toBe(true);

        const before = SubmitTally.count();

        host.render(container, slot);

        // ONE submit, as for a whole-texture target: the erase quad rides along in the
        // same render call and must not be tallied twice
        expect(render).toHaveBeenCalledTimes(1);
        expect(SubmitTally.count() - before).toBe(1);

        const call = render.mock.calls[0][0];

        expect(call.target).toBe(slot);
        // clear:true here is a whole-attachment op on both backends: it would wipe the
        // entire 2048x2048 page and every other live frame on it
        expect(call.clear).toBe(false);
        expect(call.container).not.toBe(container);

        const [quad, composed] = seen[0].children;

        // order is load-bearing: the quad clears UNDER the new frame
        expect(seen[0].children.length).toBe(2);
        expect(composed).toBe(container);
        expect(quad).toBeInstanceOf(Sprite);

        const sprite = quad as Sprite;

        expect(sprite.texture).toBe(PixiTexture.WHITE);
        expect(sprite.blendMode).toBe('erase');
        // untinted and opaque, or the two backends clear different channels: WebGPU's
        // erase colour factor is one-minus-src, WebGL's is one-minus-src-alpha
        expect(sprite.tint).toBe(0xffffff);
        expect(sprite.alpha).toBe(1);
        // one pixel proud on every side; the viewport clips the overhang for free, and
        // no rounding of the frame rect can leave an uncleared edge column
        expect(sprite.width).toBe(92);
        expect(sprite.height).toBe(132);
        expect(sprite.position.x).toBe(-1);
        expect(sprite.position.y).toBe(-1);
    });

    it('reuses one wrapper and one quad, and never retains the composed tree', () => {
        const { gpu, host } = setup();
        const slot = leaseSlot();
        const first = new Container();
        const second = new Container();
        const roots: Container[] = [];
        const quads: Container[] = [];
        const render = vi.fn((options: { container: Container }) => {
            roots.push(options.container);
            quads.push(options.container.children[0]);
        });

        gpu.init({ render } as unknown as Renderer);

        host.render(first, slot);
        host.render(second, slot);

        // zero per-call allocation: the same wrapper and the same quad both times
        expect(roots[0]).toBe(roots[1]);
        expect(quads[0]).toBe(quads[1]);

        // the wrapper holds nothing between renders, so it can never keep a composed
        // tree (or the lease it drew into) alive past the caller's own reclaim
        expect(roots[0].children.length).toBe(0);
        expect(first.parent).toBe(null);
        expect(second.parent).toBe(null);
    });

    it('empties the wrapper and unparents the tree when the submit throws', () => {
        const { gpu, host } = setup();
        const slot = leaseSlot();
        const container = new Container();
        let wrapper: Container | undefined;
        const render = vi.fn((options: { container: Container }) => {
            wrapper = options.container;

            throw new Error('device lost mid-compose');
        });

        gpu.init({ render } as unknown as Renderer);

        // a throwing renderer is not hypothetical: it is exactly what a device dying
        // between the frame's start and this submit looks like
        expect(() => host.render(container, slot)).toThrow('device lost mid-compose');

        // the wrapper is per-host and immortal, so a composed tree left parented to it
        // is a JS-heap leak rooted in an object that never dies — and the caller's own
        // reclaim can never reach it, because reclaimTree destroys a DETACHED root
        expect(wrapper).toBeDefined();
        expect(wrapper!.children.length).toBe(0);
        expect(container.parent).toBe(null);
    });

    /**
     * The non-atlas branch: whole-texture `clear: true`, no erase quad — and STILL the
     * one persistent wrapper as the render root. That last part is the leak fix, not a
     * detail: pixi's `BatcherPipe._batchersByInstructionSet` is keyed by the root's
     * RenderGroup instruction-set uid, has no GC runner and prunes nothing, and
     * `Container.destroy` never returns its pooled RenderGroup — so a throwaway root
     * strands a `DefaultBatcher` (two GPU-backed geometry buffers) per render, forever.
     * This branch is the one every chat-bubble face takes.
     */
    it('a non-slot target clears the whole texture, with no quad and one shared root', () => {
        const { gpu, host } = setup();
        const arenaTexture = host.leaseFrame(64, 32).texture;
        const slot = leaseSlot();
        const first = new Container();
        const second = new Container();
        const seen: { root: Container; children: Container[]; clear: unknown }[] = [];
        const render = vi.fn(
            (options: { container: Container; target: Texture; clear: unknown }) => {
                seen.push({
                    root: options.container,
                    children: [...options.container.children],
                    clear: options.clear,
                });
            },
        );

        gpu.init({ render } as unknown as Renderer);

        expect(gpu.isAtlasSlot(arenaTexture)).toBe(false);

        host.render(first, arenaTexture);

        expect(seen[0].clear).toBe(true);
        expect(seen[0].root).not.toBe(first);
        // the caller's tree and NOTHING else: no erase quad on this path
        expect(seen[0].children).toEqual([first]);
        // and the wrapper is emptied again, exactly as on the slot path
        expect(seen[0].root.children.length).toBe(0);
        expect(first.parent).toBe(null);

        // the same root a slot compose uses: ONE instruction-set uid for the host's
        // whole life, across both branches
        host.render(second, slot);

        expect(seen[1].root).toBe(seen[0].root);
        expect(seen[1].clear).toBe(false);
    });
});

/**
 * `assertNoSelfSample` is the runtime half of the routing rule — the enforcement that
 * packages/nitro-renderer/CLAUDE.md's routing row and AtlasArena's header both name —
 * and it ran on every slot compose under vitest while being asserted by nothing: its
 * body could be emptied, or the `if (IS_DEV)` call dropped, with the whole suite green.
 * It is the ONLY detector left if a future intermediate leases with `leaseFrame`, so
 * losing it silently means a developer sees an unexplained WebGPU validation error and
 * an auto-restart loop with no message pointing at the cause.
 */
describe('StageAvatarRasterHost self-sample assertion', () => {
    afterEach(() => vi.restoreAllMocks());

    it('errors when a slot compose samples another slot of its own page', () => {
        const { gpu, host } = setup();
        const [target, sibling] = leaseSiblingSlots(2);
        const error = vi
            .spyOn(NitroLogger, 'error')
            .mockImplementation(() => undefined);
        // nested, not the root: the walk must reach the whole tree, and a compose's
        // offending sprite is always a leaf under the body-part containers
        const tree = new Container({
            children: [new Container({ children: [new Sprite(sibling)] })],
        });

        gpu.init({ render: vi.fn() } as unknown as Renderer);

        // the failure condition is SOURCE identity, and these two slots are distinct
        // Textures over one page — exactly the shape a `leaseFrame`-by-mistake
        // intermediate takes when it lands on the target's own class
        expect(sibling).not.toBe(target);
        expect(sibling.source).toBe(target.source);

        host.render(tree, target);

        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0][0])).toContain('samples its own page');
    });

    it('stays silent for a tree over an unrelated source, and for a non-slot target', () => {
        const { gpu, host } = setup();
        const slot = leaseSlot();
        const error = vi
            .spyOn(NitroLogger, 'error')
            .mockImplementation(() => undefined);
        const tree = new Container({ children: [new Sprite(PixiTexture.WHITE)] });

        gpu.init({ render: vi.fn() } as unknown as Renderer);

        host.render(tree, slot);

        expect(error).not.toHaveBeenCalled();

        // and the arena branch never walks at all: a TextureArena texture is its own
        // source, so a tree sampling it into itself is not this failure class
        const arenaTexture = host.leaseFrame(64, 32).texture;

        host.render(
            new Container({ children: [new Sprite(arenaTexture)] }),
            arenaTexture,
        );

        expect(error).not.toHaveBeenCalled();
    });
});

/**
 * The seam the whole design turns on, end to end and with the PRODUCTION page factory:
 * `host.leaseFrame` -> `GpuService.leaseAvatarTarget` -> `AtlasArena.lease` -> a real
 * branded slot. Every other atlas assertion in the suite either injects `createPage` or
 * observes the SPILL, so without this the headline invariant ("every canonical-size
 * avatar compose lands in a slot") is proven only in unit isolation on both sides of a
 * seam nothing crosses, and the three load-bearing page-construction options are
 * asserted by a comment and enforced by nothing.
 */
/**
 * The dev gate, in BOTH directions. Emptying `assertNoSelfSample`'s body and dropping
 * the call are both caught above; the `if (IS_DEV)` guard was the one unpinned axis —
 * and it is exactly the word three prose sites assert (this host's own header,
 * AtlasArena's routing paragraph, and CLAUDE.md's enforcement row). Under vitest IsDev
 * defaults true (`?? true`), so a single-build test cannot see the guard removed: the
 * tree walk would then run on every slot compose in the SHIPPED client — the path the
 * atlas exists to serve — and log once per compose forever if it ever fired.
 */
describe('StageAvatarRasterHost self-sample assertion is dev-only', () => {
    afterEach(() => {
        vi.doUnmock('../../utils/IsDev');
        vi.resetModules();
    });

    // One fresh module graph for everything the slot branch touches: the brand lives in
    // a module WeakSet, so a slot leased from the OLD graph would not be recognised by
    // the NEW graph's isAtlasSlot and the branch under test would never be entered.
    const renderWith = async (isDev: boolean) => {
        vi.resetModules();
        vi.doMock('../../utils/IsDev', () => ({ IS_DEV: isDev }));

        const [api, adapters, atlas, service, queue] = await Promise.all([
            import('@nitrodevco/nitro-api'),
            import('../adapters/StageAvatarRasterHost'),
            import('../gpu/AtlasArena'),
            import('../gpu/GpuService'),
            import('../gpu/ReclaimQueue'),
        ]);

        const createPage: AtlasPageFactory = size =>
            new PixiTexture({
                source: new TextureSource({ width: size, height: size }),
            });
        const arena = new atlas.AtlasArena(new queue.ReclaimQueue(), { createPage });
        const target = arena.lease(90, 130)!.texture;
        const sibling = arena.lease(90, 130)!.texture;
        const gpu = new service.GpuService();
        const host = new adapters.StageAvatarRasterHost(gpu);
        const render = vi.fn();
        const error = vi
            .spyOn(api.NitroLogger, 'error')
            .mockImplementation(() => undefined);

        gpu.init({ render } as unknown as Renderer);
        host.render(new Container({ children: [new Sprite(sibling)] }), target);

        const errors = error.mock.calls.length;

        error.mockRestore();

        return { errors, rendered: render.mock.calls.length };
    };

    it('walks and reports in a dev build', async () => {
        expect(await renderWith(true)).toEqual({ errors: 1, rendered: 1 });
    });

    it('does not walk the tree at all in a production build', async () => {
        // the compose still happens; only the diagnostic walk is absent
        expect(await renderWith(false)).toEqual({ errors: 0, rendered: 1 });
    });
});
describe('StageAvatarRasterHost against a live device', () => {
    let installed: Renderer | undefined;

    const install = async (render = vi.fn()) => {
        autoDetect.mockResolvedValueOnce({
            render,
            destroy: vi.fn(),
        } as unknown as Renderer);

        installed = await PrepareRenderer({ skipEvents: false });

        const gpu = new GpuService();

        return { gpu, host: new StageAvatarRasterHost(gpu), render };
    };

    // the module renderer slot is process-global: leaving it populated would make every
    // later headless case in this file silently mint real pages
    afterEach(() => {
        if (installed) ReleaseRenderer(installed);

        installed = undefined;
        vi.restoreAllMocks();
    });

    it('leaseFrame mints a real page and returns a branded slot', async () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const { gpu, host, render } = await install();

        const handle = host.leaseFrame(90, 130);

        expect(gpu.isAtlasSlot(handle.texture)).toBe(true);

        // the three page-construction constraints, each load-bearing and each otherwise
        // enforced by nothing: antialias:true breaks loadOp:'load' persistence (MSAA
        // attachments carry storeOp 'discard'), resolution != 1 rescales every frame
        // rect at bind, and autoGarbageCollect:true lets pixi's GC unload() — not
        // destroy() — the page, silently re-uploading it BLANK with no error
        const pageOptions = create.mock.calls
            .map(call => call[0])
            .find(options => options?.width === 2048);

        expect(pageOptions).toEqual({
            width: 2048,
            height: 2048,
            resolution: 1,
            antialias: false,
            autoGarbageCollect: false,
        });

        // the page's one-time clear, and nothing else: the slot is not rendered yet
        expect(render).toHaveBeenCalledTimes(1);
        expect(render.mock.calls[0][0]).toMatchObject({ clear: true });

        // gutter-inset first cell of the 90x130 class
        expect(handle.texture.frame).toMatchObject({
            x: 2,
            y: 2,
            width: 90,
            height: 130,
        });

        expect(gpu.atlasStats).toEqual({
            pages: 1,
            slotsLive: 1,
            slotsFree: 314,
            spillsAtCap: 0,
            spillsNoDevice: 0,
            pagesReclaimed: 0,
            bytes: 16777216,
        });

        // slots count as leases: letting the avatar workload migrate into the atlas and
        // silently drop out of `leases` would read as a leak fix that never happened
        expect(gpu.stats.leases).toBe(1);
    });

    it('destroys the page when its one-time clear throws, and spills', async () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const { gpu, host } = await install(
            vi.fn(() => {
                throw new Error('device dying');
            }),
        );

        // a live-but-failing device: the factory's renderer check passed and the clear
        // submit threw anyway. `lease` is a total function or it is nothing — the
        // caller's `atlas.lease(w, h) ?? arena.lease(w, h)` sits under every
        // socket-driven avatar repaint and `??` cannot catch a throw.
        const handle = host.leaseFrame(90, 130);
        const page = create.mock.results
            .map(result => result.value as RenderTexture)
            .find(texture => texture.width === 2048);

        expect(page).toBeDefined();
        // the half-built page is destroyed for real here — this is the one assertion
        // that runs the catch path with a live TextureUtils.destroyTexture rather than
        // a suite-wide spy, so a leaked 16.78 MB page per failed mint would go red
        expect(page!.destroyed).toBe(true);

        // nothing half-built survives: no page recorded, one counted spill, and an
        // arena texture of the right size in the caller's hand
        expect(gpu.isAtlasSlot(handle.texture)).toBe(false);
        expect(handle.texture.width).toBe(90);
        expect(handle.texture.height).toBe(130);
        expect(gpu.atlasStats).toMatchObject({
            pages: 0,
            slotsLive: 0,
            spillsNoDevice: 1,
            spillsAtCap: 0,
        });

        // and the factory LATCHES for this generation. The renderer check cannot see a
        // live-but-failing device, so without the latch every canonical lease mints and
        // destroys 16.78 MB — at compose rate, for as long as the device stays sick,
        // with only a spill counter moving.
        host.leaseFrame(90, 130);
        host.leaseFrame(128, 80);

        expect(create.mock.calls.filter(call => call[0]?.width === 2048).length).toBe(
            1,
        );
        expect(gpu.atlasStats.spillsNoDevice).toBe(3);
    });

    it('leaseScratch never returns a slot, even at a canonical size', async () => {
        const { gpu, host } = await install();

        // 90x130 IS the atlas's largest class. This is the assertion that pins the
        // compose-samples-its-own-page class shut: an intermediate that will be sampled
        // back into a compose must not share a source with that compose's target, and
        // routing — not size — is what decides it.
        const scratch = host.leaseScratch(90, 130);

        expect(scratch.texture.width).toBe(90);
        expect(scratch.texture.height).toBe(130);
        expect(gpu.isAtlasSlot(scratch.texture)).toBe(false);

        // and it did not touch the atlas at all: no page minted, no spill counted
        expect(gpu.atlasStats.pages).toBe(0);
        expect(gpu.atlasStats.spillsAtCap).toBe(0);
        expect(gpu.atlasStats.spillsNoDevice).toBe(0);
    });

    /**
     * `GpuService.flushFrame` is the ONLY production caller of `AtlasArena.
     * evictIdlePages`, and every reclaim case in AtlasArena.test.ts drives the arena's
     * sweep directly — so deleting that one line left the entire suite green while the
     * atlas reverted to the one-way ratchet the whole page budget rests on (pages never
     * returned, `pagesReclaimed` 0 for the session, the abandoned canvas family's pages
     * stranded for the device epoch, and the MAX_PAGES arithmetic, the CLAUDE.md
     * enforcement row and the design doc all quietly false). This drives a real page
     * through the real service instead: mint, empty, wait out the window, flush.
     */
    it('gpu.flushFrame is what drives idle page reclaim', async () => {
        // the service's arena takes the default `performance.now` clock; the spy is the
        // seam, so the 10 s window is deterministic without an injection point that
        // exists only for tests
        const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
        const create = vi.spyOn(RenderTexture, 'create');
        const { gpu, host } = await install();
        const handle = host.leaseFrame(90, 130);
        const page = create.mock.results
            .map(result => result.value as RenderTexture)
            .find(texture => texture.width === 2048);

        expect(page).toBeDefined();
        expect(gpu.atlasStats.pages).toBe(1);

        handle.release();
        gpu.flushFrame();
        gpu.flushFrame();

        // the cell is back and the page holds nothing, but the window has not elapsed
        expect(gpu.atlasStats).toMatchObject({
            pages: 1,
            slotsLive: 0,
            pagesReclaimed: 0,
        });

        clock.mockReturnValue(10000);
        gpu.flushFrame();

        expect(gpu.atlasStats).toMatchObject({
            pages: 0,
            bytes: 0,
            pagesReclaimed: 1,
        });
        // the destroy is queued like every other one here and lands on the NEXT flush
        expect(page!.destroyed).toBe(false);

        gpu.flushFrame();

        expect(page!.destroyed).toBe(true);
    });
});
