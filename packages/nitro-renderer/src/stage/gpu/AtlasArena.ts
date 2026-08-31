import { Container, Rectangle, RenderTexture, Texture } from 'pixi.js';

import { HabboAvatarGeometry } from '../../avatar/data/HabboAvatarGeometry';
// the brand lives in a leaf that imports nothing (utils/AtlasSlotBrand): TextureUtils
// has to refuse a slot and this file has to mint one, and defining it here made those
// two modules a bidirectional ESM cycle
import { brandAtlasSlot } from '../../utils/AtlasSlotBrand';
import { GetRenderer } from '../../utils/GetRenderer';
import { TextureDeathAudit } from '../../utils/TextureDeathAudit';
import { TextureUtils } from '../../utils/TextureUtils';
import type { ReclaimQueue } from './ReclaimQueue';
import type { LeaseBackend } from './TextureLease';
import { TextureLease } from './TextureLease';

// `undefined` means "no page could be minted right now" — never an error. A page must
// be cleared before its first slot is composed, and a clear is a renderer submit, so a
// dead or absent device makes the mint impossible; `lease` turns that into a counted
// spill rather than a throw.
export type AtlasPageFactory = (size: number) => Texture | undefined;
export type AtlasSlotFactory = (page: Texture, frame: Rectangle) => Texture;

// injection seams for headless tests; production uses the defaults below
export type AtlasArenaHooks = {
    createPage?: AtlasPageFactory;
    createSlot?: AtlasSlotFactory;
};

export type AtlasStats = {
    pages: number;
    slotsLive: number;
    slotsFree: number;
    // Split by CAUSE, because the two mean opposite things to the step-8 acceptance
    // read: `spillsAtCap` moving means every one of the ten pages holds a live cell —
    // real demand above the budget, never the idle window's latency, since a mint at
    // the cap reclaims a fully-free page rather than counting one here — and must stay
    // 0, while `spillsNoDevice` moves on every device restart and is expected. One
    // counter could not tell "the atlas is full" from "the GPU restarted twice" — and
    // then `invalidateAll` erased both.
    spillsAtCap: number;
    spillsNoDevice: number;
    // monotonic for the process, deliberately NOT zeroed by `invalidateAll`: it is the
    // proof idle page reclaim actually ran. Flat `pages` alone is equally satisfied by
    // a dead reclaim path in a room that never grew.
    pagesReclaimed: number;
    bytes: number;
};

// pixi's own pool idiom for per-class occupancy (utils/pool/PoolGroup.stats()), with
// the canonical size folded in as `key` so the roll-up is an ordered array rather than
// a Map the overlay would have to iterate to serialise
export type AtlasClassStats = {
    key: string;
    free: number;
    used: number;
    size: number;
};

const PAGE_SIZE = 2048;

// 2 px per side, so a linearly sampled edge texel of one slot can never reach a
// neighbour's pixels. It buys nothing against overdraw — pixi sets no scissor rect
// anywhere, but a render into a slot is clipped by the viewport RenderTargetSystem
// derives from `texture.frame`, and triangles cannot emit fragments outside it.
const GUTTER = 2;

/**
 * Leak rule 4 — the bound and its arithmetic, stated where the bound is declared.
 *
 * `MAX_PAGES = 10` is a global cap across all classes, and it bounds the pages holding
 * LIVE cells, not the sum over the device epoch. Two paths return a page to the budget:
 * the idle sweep (`evictIdlePages`, after `idlePageEvictMs`) and, at the cap, `lease`
 * itself — a mint that would otherwise spill takes back the longest-idle page that
 * holds no live cell, ignoring the window (`reclaimIdlestFreePage`). The second exists
 * so that the idle window is a hysteresis policy and never a reason to spill, which is
 * what leaves `spillsAtCap` meaning exactly one thing: ten pages ALL holding live
 * cells. Without either path the cap would be compared against an unbounded quantity —
 * every class ever touched, for the life of the device — and one zoom cycle would
 * exhaust it permanently.
 *
 * Slots per 2048² page, by class (`cellW = w + 4`, `cols = floor(2048 / cellW)`):
 *
 *     90x130 -> 21 x 15 =  315      45x72 -> 41 x 26 = 1066
 *     128x80 -> 15 x 24 =  360      64x50 -> 30 x 37 = 1110
 *     192x120 -> 10 x 16 = 160      96x70 -> 20 x 27 =  540
 *                                   64x70 -> 30 x 27 =  810
 *
 * Only THREE of the seven are reachable at large zoom and FOUR at small, which is what
 * makes 10 survivable at all. `HabboAvatarGeometry` gives the large canvas Vertical,
 * Sitting, Horizontal and SnowwarsHorizontal but NO Swim, and `AvatarModelGeometry`'s
 * canvas lookup has no fallback, so a swimming avatar at large zoom composes nothing —
 * 64x70 can only ever be allocated at small zoom. Sitting and Vertical are the SAME
 * size in both families and dedupe to one class, so a room where everyone sits costs
 * exactly what one where everyone stands costs.
 *
 * The demand this is sized against, after step 7 raises `AvatarImage.FULL_IMAGE_BUDGET`
 * to 8 and `SharedFullImageCache.BUDGET` to 512. A page is charged per class and rounds
 * up, so the cost is sum over classes of ceil(live / slotsPerPage):
 *
 *     large zoom   200 avatars x 8 frames = 1600 live 90x130 -> 6 pages (the design's
 *                  200 x 8 + 512 = 2112 worst case -> 7), plus one 128x80 page once lay
 *                  poses appear                                             =  7-8
 *     small zoom   the same frame count in 45x72 is 2 pages, plus one 64x50, plus (only
 *                  with a snowwar or a swimmer present) 96x70 and 64x70     =  3-5
 *
 * THOSE TWO ADD after a completed zoom cycle, and the comfortable answer — that a
 * family swap merely moves one budget between classes — is not the true one.
 * `AvatarVisualization` keeps one `AvatarImage` PER SCALE in `_cachedAvatars` and never
 * disposes the abandoned one; its periodic sweep calls `disposeInactiveActionCache`,
 * which drops body-part caches and not the full-image cache. So after a zoom out/in
 * cycle both canvas families hold their composed frames live until the figure changes
 * or the avatar leaves the room. The honest peak is 6 + 1 + 2 + 1 = 10 for the ordinary
 * four-class room (90x130 + 128x80 + 45x72 + 64x50) at full step-7 saturation, i.e. the
 * cap sized exactly to that worst case with no margin above it, and 11-12 once the
 * exotic classes (snowwars 192x120, swim 64x70) are co-resident with it. What keeps a
 * real room under the number is not margin: it is that saturating BOTH families needs
 * the room to have dwelt at both zooms long enough to fill eight DISTINCT frames per
 * avatar in each.
 *
 * So: the reclaim above absorbs the TRANSITION, which is where the V8 one-way ratchet
 * lived — the instant a family's last cell goes its pages are free, and a mint at the
 * cap takes one back on the spot instead of spilling for the 10 s the window would
 * otherwise cost. It cannot absorb two families' LIVE frames, and nothing in this file
 * can. `spillsAtCap` moving is therefore a TRUE report of demand above ten pages of
 * live frames rather than an artefact of the eviction policy, with `classStats` naming
 * the class that lost; the levers are the step-7 budgets or that retained per-scale
 * variant, never this cap, which is pinned at 10 from the other side by the sampler
 * cliff below. The spill itself is graceful: that one lease falls back to a TextureArena
 * texture, which is exactly the pre-atlas behaviour for that frame.
 *
 * Bytes, in ONE unit, because the overlay prints MiB (`bytes / 1048576`) and the two
 * conventions disagree by 5% at exactly the size that matters: 16 MiB per page, 160
 * MiB at the cap. That is ADDITIVE to, and outside, `AssetManager`'s collection budget
 * (default 512 MB) — that sweep sums `GraphicAssetCollection.byteEstimate` only and
 * can neither see nor evict a page, a TextureArena texture or a plane raster.
 *
 * The cap is NOT raised, and the reason is draw calls rather than memory. Pages compete
 * for the same 16 WebGPU sampler slots as room, wall and furni sources in any one batch
 * (`GpuLimitsSystem` takes min(maxSampledTexturesPerShaderStage, maxSamplersPerShader-
 * Stage), 16 by default; `Batcher.break` flushes at `count >= maxTextures` and every
 * recurring source re-registers in the next batch). In the sparse room the step-8 soak
 * measures, non-avatar sources number ~4-6, so pages start costing draw calls at
 * P ~= 10-12: raising the cap is the one option that makes the atlas cost exactly what
 * it was built to save, in the very room the acceptance gate uses. Shrinking the page
 * is worse in both directions (1024² packs 90x130 at 78.1% against 2048²'s 87.9% and
 * needs 23 co-resident sources for the step-7 working set); growing it to 4096² makes
 * the first page of a cold one-frame class cost 67 MB.
 */
const MAX_PAGES = 10;

/**
 * One 2048² page. Per-PAGE accounting (not one flat free list per class) is what makes
 * reclaim possible at all: "is page N fully free" has to be O(1), and a class-wide
 * free list of absolute cell ids cannot answer it. It also removes the occupancy
 * discrepancy the overlay used to show — a slot leaves `slots` in the same deferred
 * callback that returns its cell, so a released-but-not-yet-reclaimed cell is counted
 * as USED by both the roll-up and the per-class stats, never as missing from both.
 */
type AtlasPage = {
    readonly texture: Texture;
    // returned cells of this page, LIFO; a per-class fixed cell grid means a free cell
    // fits any request of its class, so fragmentation cannot exist and no packer is
    // needed
    readonly free: number[];
    // next never-yet-used cell on this page; cells below it are live or in `free`
    cursor: number;
    // The leased slot Textures of this page. It is the live-cell COUNT (`size` is what
    // reclaim tests against — a page is reclaimable only at 0) and, at `invalidateAll`,
    // the list of views onto this page's source that a sprite may still be holding and
    // that therefore have to be retired rather than merely dropped. One authority for
    // both, because a separate counter beside the same lifetime is precisely the pair
    // that drifts.
    readonly slots: Set<Texture>;
    // wall-clock ms (arena `now()`) at which `live` last reached 0, or at mint. A frame
    // denomination would shrink the real window on high-refresh displays and stretch it
    // in hidden tabs — same reasoning as TextureArena's idle window.
    idleSince: number;
};

type AtlasClass = {
    readonly key: string;
    readonly width: number;
    readonly height: number;
    readonly cellWidth: number;
    readonly cellHeight: number;
    readonly columns: number;
    readonly slotsPerPage: number;
    // sparse on purpose: a reclaimed page leaves a hole rather than shifting its
    // neighbours, because a cell id IS `pageIndex * slotsPerPage + cell` and every
    // live lease of every other page depends on those indices not moving. The array is
    // bounded by the class's high-water page count (<= MAX_PAGES), since a mint reuses
    // a hole before it appends.
    readonly pages: (AtlasPage | undefined)[];
    readonly freePageIndices: number[];
    pageCount: number;
    live: number;
};

type SlotRef = { klass: AtlasClass; id: number };

// The seven distinct frame sizes an avatar compose can ever ask for, derived from the
// geometry the compose itself measures against rather than restated: large 90x130
// (vertical/sitting), 128x80 (horizontal), 192x120 (snowwars); small 45x72, 64x50,
// 96x70, 64x70 (swim). Anything else is not an avatar frame and spills to TextureArena.
const canonicalSizes = (): { width: number; height: number }[] => {
    const seen = new Set<string>();
    const sizes: { width: number; height: number }[] = [];

    for (const canvas of HabboAvatarGeometry.canvases) {
        for (const geometry of canvas.geometries) {
            const key = `${geometry.width}x${geometry.height}`;

            if (seen.has(key)) continue;

            seen.add(key);
            sizes.push({ width: geometry.width, height: geometry.height });
        }
    }

    return sizes;
};

/**
 * Fixed-cell texture atlas for composed avatar frames.
 *
 * Why it exists: batch texture identity is TextureSource identity, never Texture
 * identity (pixi Batcher.break reads `texture._source` and keys `textureBatch.ids` by
 * source uid), and the patched bind-group cache hashes those same source uids in
 * order. 200 avatars holding 200 distinct slot Textures whose `.source` is one page
 * therefore occupy ONE batch slot, ONE bind-group key dimension and ONE RenderTarget
 * — collapsing an ordered-tuple key space, not merely a set. A frame swap between two
 * slots of one page no longer even invalidates the batch (`checkAndUpdateTexture`
 * keys on `texture._source.uid`).
 *
 * This is PERF/LOAD work and nothing else. The descriptor-heap exhaustion is closed by
 * the pixi patch and the bounded caches it installs, which are sufficient on their own;
 * the atlas buys fewer novel batch identities per second at an unchanged compose rate.
 * It is also a memory REGRESSION at every occupancy — a 90x130 page holds 315 x 46 800
 * useful bytes in 16.78 MB (87.9% at full, ~3x the per-frame arena cost at a typical
 * ~118 live frames) — so `atlas.bytes` rising by more than `arenaBytes` falls is the
 * design working, not a leak.
 *
 * Three facts this file is built on, each verified against the installed pixi:
 * - Pages must stay `antialias: false`, `resolution: 1`. An MSAA page carries storeOp
 *   'discard' for transient attachments, which is incompatible with the incremental
 *   `clear: false` compositing every slot render depends on; a resolution ≠ 1 would
 *   rescale every frame rect when the slot is bound.
 * - A slot render must never pass `clear: true`. On WebGPU that is a whole-attachment
 *   loadOp and on WebGL a bare `gl.clear` with no scissor — either wipes all 315
 *   slots of the page. The host clears a slot with an `erase`-blended quad instead.
 *   `TextureUtils.writeToTexture(container, page, true)` below is the one sanctioned
 *   `clear: true` in the atlas: it targets the PAGE, whose frame is the full source.
 * - `roundPixels` must stay false for atlas-composed content: the global uniform's
 *   `uResolution` is the page size while the projection spans only the slot, so pixel
 *   snapping would round against a ~22x-too-coarse grid and blur avatar parts.
 *   `nitro-svelte/src/core/boot/loaders.ts` sets `roundPixels: false` renderer-wide,
 *   the option carries a comment saying why, and nitro-svelte's contract carries the
 *   row — that setting is load-bearing from here on.
 *
 * THE ROUTING RULE, and it is not optional: a compose targeting page P must never
 * sample a texture whose source is page P. The page is simultaneously the colour
 * attachment (`RenderTargetSystem` keys the render target by `renderSurface.source`)
 * and the sampled binding (`Batcher` keys it by `texture._source`) — a validation error
 * on WebGPU (the pass is dropped, the frame is garbage, `uncapturederror` climbs
 * `GpuService._errorCount` and can trigger a restart that cannot fix it) and an
 * undefined-behaviour feedback loop on WebGL.
 *
 * What upholds it: `AvatarRasterHost.leaseScratch`. Only ONE avatar lease is a composed
 * frame (`AvatarImage.getImage`) and it alone calls `leaseFrame`. Every intermediate
 * that is later sampled or read back — the h_50 body-part resample, the face/imager
 * view, the part-view thumbnail, the extract wrapper — calls `leaseScratch`, which goes
 * to `TextureArena`, whose textures are their own source. This is the same separation
 * `PlaneRasterizer` has always had: the merged mask leases from `gpu.lease` and is then
 * sampled as an alpha mask on a plane whose own target is a second, separate lease.
 * That routing is also what keeps the page budget above honest: the extract and
 * part-view leases size themselves from MEASURED BOUNDS, so before it they could
 * coincidentally hit a canonical class and mint a whole 16 MiB page for one readback —
 * moving `atlas.pages`, the number step 8 reads for drift, from imager and preview
 * traffic that has nothing to do with the room's working set.
 *
 * It is ENFORCED, in dev, by `StageAvatarRasterHost.assertNoSelfSample`: every slot
 * compose walks its tree once and logs if any sprite's `texture.source` is the target's
 * source. Source identity is exactly the failure condition, so that check is not a
 * heuristic. In production the routing is the whole enforcement.
 *
 * Pages are immortal while OCCUPIED: there is no per-slot idle policy and a page is
 * never destroyed while it holds one live cell. A page whose cells are all free is
 * destroyed once it has been idle for the eviction window — or immediately, without
 * waiting out that window, when a mint at `MAX_PAGES` would otherwise spill for it —
 * through `TextureUtils.destroyTexture` (so the dying source's cached batch groups are
 * evicted first) and deferred one reclaim flush like every other destroy.
 *
 * `invalidateAll` is the other path, and it issues no GPU destroy — the device's objects
 * are gone with it — but it does NOT merely drop references, and the difference is a
 * permanent 16 MiB leak per restart. The JS graph outlives the device: a slot Texture
 * still parked on a sprite keeps `_source` pointing at the dead page, pixi checks
 * `destroyed` nowhere on the bind path, and the first frame on the NEW device would
 * allocate a fresh page for it that this arena no longer references, `stats.bytes`
 * cannot see and `GCSystem` will never unload. So every outstanding slot AND the page's
 * own Texture go through `TextureUtils.retireLostTexture`, which shrinks the shared
 * source to 1x1 and `destroy(false)`s each view onto it — capping what an unreachable
 * holder can cost and detaching the `'resize'` listeners so the orphan dies with its
 * last holder. `page.slots` exists to make that list answerable; it is the same set
 * whose `size` is the page's live-cell count.
 *
 * Page sources opt out of pixi's texture GC explicitly (the GC calls `unload()`, not
 * `destroy()`, so a mis-flagged page would silently re-upload blank with no error at
 * all) — which is also why the orphan above could never have been collected GPU-side.
 */
export class AtlasArena implements LeaseBackend {
    private _reclaim: ReclaimQueue;
    private _hooks: AtlasArenaHooks | undefined;
    private _createPage: AtlasPageFactory;
    private _createSlot: AtlasSlotFactory;
    private _idlePageEvictMs: number;
    private _now: () => number;
    private _classes = new Map<string, AtlasClass>();
    private _slots = new WeakMap<Texture, SlotRef>();
    private _generation = 0;
    private _pages = 0;
    private _slotsLive = 0;
    private _slotsFree = 0;
    private _spillsAtCap = 0;
    private _spillsNoDevice = 0;
    private _pagesReclaimed = 0;

    constructor(
        reclaim: ReclaimQueue,
        hooks?: AtlasArenaHooks,
        // 10 s, not TextureArena's 3 s, and the difference is the unit cost: a page is
        // 16.78 MB and a zoom dwell is seconds, so a short window would re-mint a whole
        // page on every zoom wobble. Long enough to ride out a transition, short enough
        // that an abandoned canvas family is gone before the next one needs its slot.
        idlePageEvictMs: number = 10000,
        now: () => number = () => performance.now(),
    ) {
        this._reclaim = reclaim;
        this._hooks = hooks;
        this._createPage = hooks?.createPage ?? createPageFactory();
        this._createSlot =
            hooks?.createSlot ??
            ((page, frame) =>
                // the frame ALWAYS goes through the constructor: it sets `noFrame`
                // false, and only that pins the rect — a `noFrame` texture resets its
                // frame to the whole source on any source update, silently turning a
                // slot into a whole-page target
                new Texture({ source: page.source, frame }));
        this._idlePageEvictMs = idlePageEvictMs;
        this._now = now;

        for (const { width, height } of canonicalSizes()) {
            const cellWidth = width + GUTTER * 2;
            const cellHeight = height + GUTTER * 2;
            const columns = Math.floor(PAGE_SIZE / cellWidth);
            const rows = Math.floor(PAGE_SIZE / cellHeight);
            const key = `${width}x${height}`;

            this._classes.set(key, {
                key,
                width,
                height,
                cellWidth,
                cellHeight,
                columns,
                slotsPerPage: columns * rows,
                pages: [],
                freePageIndices: [],
                pageCount: 0,
                live: 0,
            });
        }
    }

    public get generation(): number {
        return this._generation;
    }

    /**
     * Every number is a maintained counter, never a walk. `GpuService.stats` reads
     * `slotsLive` and `NitroStage.getGpuStats` reads this whole struct in the same
     * assembly, so one overlay poll used to iterate the class table twice — harmless
     * at 1 Hz, but the getter is on `GpuService.stats`, which nothing stops a future
     * caller reading per frame.
     */
    public get stats(): AtlasStats {
        return {
            pages: this._pages,
            slotsLive: this._slotsLive,
            slotsFree: this._slotsFree,
            spillsAtCap: this._spillsAtCap,
            spillsNoDevice: this._spillsNoDevice,
            pagesReclaimed: this._pagesReclaimed,
            bytes: this._pages * PAGE_SIZE * PAGE_SIZE * 4,
        };
    }

    /** the one number `GpuService.stats` needs, without building the struct for it */
    public get slotsLive(): number {
        return this._slotsLive;
    }

    /**
     * Per-class occupancy, and the number step 8 actually reads: max over classes of
     * `used / size`. The global `slotsFree` cannot serve that question — at the cap a
     * starving class reports thousands of free cells belonging to somebody else, which
     * is exactly the state a one-way page ratchet produces.
     */
    public classStats(): AtlasClassStats[] {
        const stats: AtlasClassStats[] = [];

        for (const klass of this._classes.values()) {
            const size = klass.pageCount * klass.slotsPerPage;

            stats.push({
                key: klass.key,
                free: size - klass.live,
                used: klass.live,
                size,
            });
        }

        return stats;
    }

    /**
     * A slot lease for a canonical avatar frame, or `undefined` when the caller must
     * spill to `TextureArena`. Three reasons, and only two of them are counted:
     *
     * - A **non-canonical size** is not a spill. It is the caller asking a pool that
     *   was never going to serve it — resampled body parts and extract-sized bounds do
     *   it constantly at steady state — and counting those would give the spill
     *   counters a permanent slope, which both masks the one thing they are for and
     *   guarantees a false positive against the step-8 acceptance condition
     *   (`spillsAtCap` flat at steady state).
     * - The **page cap** reached with every page of EVERY class holding at least one
     *   live cell — a fully-free page anywhere is taken back first rather than counted
     *   here: degraded, counted as `spillsAtCap`. This is the step-8 acceptance signal,
     *   and because of that reclaim it names real simultaneous demand above ten pages
     *   of live frames and never the eviction policy's latency.
     * - **No live device** to mint a page on, or a device whose page clear threw:
     *   degraded, counted as `spillsNoDevice`, and expected to move on every restart.
     *
     * `lease` never throws. On the device-loss path `GetRenderer()` is `undefined` for
     * the whole restart window while socket-driven avatar repaints keep arriving, and
     * the caller's `atlas.lease(w, h) ?? arena.lease(w, h)` has to stay a total
     * function there — `??` cannot catch a throw.
     */
    public lease(width: number, height: number): TextureLease | undefined {
        const klass = this._classes.get(`${width}x${height}`);

        if (!klass) return undefined;

        let index = this.pageIndexWithCapacity(klass);

        if (index < 0) {
            // At the cap, a fully-free page is budget this arena is already holding —
            // taking it back here rather than waiting out the idle window is what stops
            // the eviction policy from ever being the reason a lease spills, and it is
            // the whole of the zoom-transition case: the abandoned family's pages are
            // free the instant its last cell goes.
            if (this._pages >= MAX_PAGES && !this.reclaimIdlestFreePage()) {
                this._spillsAtCap++;

                return undefined;
            }

            const texture = this._createPage(PAGE_SIZE);

            // no device (or a device whose clear threw): nothing is half-built — no
            // cell was taken and no page recorded, so the next lease after the restart
            // retries
            if (!texture) {
                this._spillsNoDevice++;

                return undefined;
            }

            const page: AtlasPage = {
                texture,
                free: [],
                cursor: 0,
                slots: new Set(),
                idleSince: this._now(),
            };

            index = klass.freePageIndices.pop() ?? klass.pages.length;
            klass.pages[index] = page;
            klass.pageCount++;
            this._pages++;
            this._slotsFree += klass.slotsPerPage;
        }

        const page = klass.pages[index]!;
        const cell = page.free.pop() ?? page.cursor++;
        const id = index * klass.slotsPerPage + cell;

        // ONE Texture PER LEASE, not one cached Texture per cell — and that is a
        // requirement, not the cheaper of two equal options. A cell is handed from one
        // avatar to the next, and three separate consumers downstream decide "this is
        // different content" by Texture OBJECT IDENTITY: `AvatarHitmaskRegistry` keys
        // its pose-mask states and memos by Texture (a reused object would serve avatar
        // A's silhouette for avatar B until the next capture), `ObjectNode` raises
        // `SpriteDirtyFlags.TEXTURE` only on `sprite.texture !== texture`, and
        // `RoomObjectSprite.texture` early-returns on `this._texture === texture` —
        // with `FurnitureMannequinVisualization.getTexture` having no
        // `updateSpriteCounter` bump to fall back on. Per-cell reuse would turn every
        // one of those into a silent wrong-avatar frame; per-lease minting makes them
        // strictly more sensitive, and turns a stale holder into a destroyed texture,
        // which is loud.
        //
        // The costs, stated so they are not rediscovered: one Texture + one Rectangle
        // per lease (not per frame — the repaint-in-place branch of
        // `AvatarImage.getImage` keeps its lease, which is most blink/talk traffic),
        // and a fresh lease always starts with an empty hitmask memo, so a re-leased
        // cell pays one idle mask compose. The listener leak this shape would otherwise
        // cause is closed by the `destroy(false)` in the reclaim callback below, pinned
        // by AtlasArena.test.ts's listener-flatness case.
        const texture = this._createSlot(page.texture, this.frameOf(klass, id));

        brandAtlasSlot(texture);
        this._slots.set(texture, { klass, id });

        page.slots.add(texture);
        klass.live++;
        this._slotsLive++;
        this._slotsFree--;

        return new TextureLease(texture, this, this._generation);
    }

    public handleFinalRelease(lease: TextureLease): void {
        // stale generation: the slot belongs to a dead device's page — drop it, and
        // never destroy (the GPU object is already gone) or re-list it
        if (lease.generation !== this._generation) return;

        const texture = lease.texture;
        const slot = this._slots.get(texture);

        if (!slot) return;

        this._slots.delete(texture);

        // Deferred to the next reclaim flush for the same reason TextureArena defers:
        // a slot must never be repainted under a sprite that displayed it this frame.
        // The occupancy counters move HERE, not above: a released-but-not-yet-returned
        // cell is still held, and decrementing `_slotsLive` eagerly while the cell
        // rejoined `free` a frame later left the overlay's two occupancy numbers
        // permanently disagreeing by the in-flight count.
        this._reclaim.add(() => {
            if (lease.generation !== this._generation) return;

            const { klass, id } = slot;
            const page = klass.pages[Math.floor(id / klass.slotsPerPage)];

            if (!page) return;

            page.free.push(id % klass.slotsPerPage);
            page.slots.delete(texture);

            // the idle clock starts when the page empties, not when it was minted
            if (page.slots.size === 0) page.idleSince = this._now();

            klass.live--;
            this._slotsLive--;
            this._slotsFree++;

            // The dominant texture death in the process once the atlas is live — one
            // per lease release, against ~288 composes/s — so it is aggregated per page
            // source rather than pushed through `TextureDeathAudit.record`: 64 of these
            // wrap the whole ring in a fraction of a second and the post-mortem
            // NitroStage dumps on a validation error would hold one repeated page uid
            // and nothing else, every real death already overwritten. `recordSlotDeath`
            // is deliberately not `destroyTexture`: no evict (see below) and no
            // `destroy(true)`.
            TextureDeathAudit.recordSlotDeath(texture.source);

            // `destroy(false)` — never `destroy(true)`, and never through
            // TextureUtils.destroyTexture. The page source is NOT dying: destroying it
            // would take the whole page, and evicting its cached batch groups would
            // throw away the collapse this arena exists to create. The one thing that
            // must happen is detaching the 'resize' listener the Texture constructor
            // put on the page source — a page outlives every slot on it, so its emitter
            // would otherwise retain every slot Texture ever minted.
            texture.destroy(false);
        });
    }

    /**
     * Destroy pages that hold no live cell and have not for the idle window. Modelled
     * on `TextureArena.evictIdle` and called from the same place — `GpuService.
     * flushFrame`, inside the reclaim phase, with the destroy queued so it lands on the
     * NEXT flush and routes through `TextureUtils.destroyTexture`'s evict-before-destroy.
     *
     * This and `reclaimIdlestFreePage` are what make `MAX_PAGES` a bound on the live
     * working set rather than on the sum over the device epoch. Without them, one zoom
     * out/in cycle — an ordinary one-click UI action that swaps the whole canvas
     * family — permanently strands the abandoned family's pages, and the first class to
     * arrive afterwards with no page of its own is refused for the rest of the epoch
     * while global occupancy sits near 1%. This sweep is the unhurried half: it returns
     * pages nobody is waiting for, so the budget is already correct by the time a mint
     * needs it, and it is the only half that runs when the arena is nowhere near the
     * cap. `GpuService.flushFrame` is its ONLY caller, which is why that call is pinned
     * end to end in AvatarRasterHost.test.ts rather than only through this method.
     */
    public evictIdlePages(): void {
        const now = this._now();

        for (const klass of this._classes.values()) {
            for (let i = 0; i < klass.pages.length; i++) {
                const page = klass.pages[i];

                if (!page || page.slots.size > 0) continue;
                if (now - page.idleSince < this._idlePageEvictMs) continue;

                this.reclaimPage(klass, i);
            }
        }
    }

    /**
     * The cap's escape hatch, and the reason `spillsAtCap` names real demand rather
     * than the eviction policy's latency: at the cap, give the longest-idle page that
     * holds no live cell back to the budget REGARDLESS of the idle window, so the mint
     * can proceed. Longest-idle rather than first-found because the window is a
     * hysteresis against page churn (a 16.78 MB mint on every zoom wobble), and taking
     * the page most recently emptied is exactly the one most likely to be wanted again.
     *
     * Bounded by MAX_PAGES entries across seven classes, and reached only on the mint
     * path at the cap — never per lease, never per frame.
     */
    private reclaimIdlestFreePage(): boolean {
        let victim: AtlasClass | undefined;
        let victimIndex = -1;
        let oldest = Number.POSITIVE_INFINITY;

        for (const klass of this._classes.values()) {
            for (let i = 0; i < klass.pages.length; i++) {
                const page = klass.pages[i];

                if (!page || page.slots.size > 0) continue;
                if (page.idleSince >= oldest) continue;

                oldest = page.idleSince;
                victim = klass;
                victimIndex = i;
            }
        }

        if (!victim) return false;

        this.reclaimPage(victim, victimIndex);

        return true;
    }

    /**
     * Drop one fully-free page from the budget. The counters move HERE and the destroy
     * is queued, so for one flush the device holds a page this arena no longer counts —
     * bounded at one page on the mint path and at the sweep's own set on the idle path,
     * and it is the same next-flush deferral every destroy here uses. `destroyTexture`
     * rather than `destroy(true)`, because the dying page source's cached batch groups
     * have to be evicted before it goes.
     */
    private reclaimPage(klass: AtlasClass, index: number): void {
        const page = klass.pages[index];

        if (!page) return;

        klass.pages[index] = undefined;
        klass.freePageIndices.push(index);
        klass.pageCount--;
        this._pages--;
        this._pagesReclaimed++;
        this._slotsFree -= klass.slotsPerPage;

        this._reclaim.add(() => TextureUtils.destroyTexture(page.texture));
    }

    /**
     * Device loss: bump the generation, retire every JS view onto a dead page, drop the
     * pages, zero the counters. NO GPU destroy is issued — the device's objects are
     * already gone — and nothing routes through `TextureUtils.destroyTexture`, because
     * the dead page's cached batch groups are `BatchGroupCacheControl.clear()`'s job
     * wholesale, one step later in the same `GpuService.restart`.
     *
     * Dropping references is NOT sufficient, and that is the whole of this method. The
     * arena's own reference is not the only one: `handleFinalRelease` returns early for
     * a stale-generation lease, so an outstanding slot is never `destroy(false)`ed and
     * every sprite still holding one keeps `_source` pointing at the dead 2048² page —
     * `FurnitureMannequinVisualization.getTexture` parks a composed frame in a furniture
     * sprite record that re-fetches only on an object/model/animation change. One such
     * holder resurrects a whole page on the new device, invisibly to `stats.bytes`;
     * `TextureUtils.retireLostTexture` carries the argument and the pixi citations. The
     * page's own `Texture` goes through it too, so the source's emitter stops retaining
     * that wrapper as well and every view onto the orphan is accounted for.
     */
    public invalidateAll(): void {
        this._generation++;

        for (const klass of this._classes.values()) {
            for (const page of klass.pages) {
                if (!page) continue;

                for (const slot of page.slots) TextureUtils.retireLostTexture(slot);

                page.slots.clear();
                TextureUtils.retireLostTexture(page.texture);
            }

            klass.pages.length = 0;
            klass.freePageIndices.length = 0;
            klass.pageCount = 0;
            klass.live = 0;
        }

        this._pages = 0;
        this._slotsLive = 0;
        this._slotsFree = 0;
        this._spillsAtCap = 0;
        this._spillsNoDevice = 0;

        // `_pagesReclaimed` is deliberately NOT zeroed: it is a lifetime counter, and
        // its whole job is to prove the reclaim path is alive across a session.

        // a fresh factory, i.e. a fresh mint-failure latch — the sick device that
        // latched it is the one being replaced
        this._createPage = this._hooks?.createPage ?? createPageFactory();
    }

    // first page of the class with a free cell; -1 when every page is full (or the
    // class holds none). Bounded by the class's page count, which is bounded by
    // MAX_PAGES, so this is a scan of at most ten entries.
    private pageIndexWithCapacity(klass: AtlasClass): number {
        for (let i = 0; i < klass.pages.length; i++) {
            const page = klass.pages[i];

            if (!page) continue;
            if (page.free.length || page.cursor < klass.slotsPerPage) return i;
        }

        return -1;
    }

    // cell id -> the gutter-inset rect inside its page; integral by construction, which
    // the viewport derivation (`frame.x * resolution + 0.5 | 0`) depends on
    private frameOf(klass: AtlasClass, id: number): Rectangle {
        const cell = id % klass.slotsPerPage;
        const column = cell % klass.columns;
        const row = Math.floor(cell / klass.columns);

        return new Rectangle(
            column * klass.cellWidth + GUTTER,
            row * klass.cellHeight + GUTTER,
            klass.width,
            klass.height,
        );
    }
}

// The owner of the empty tree every page clear renders — named here because the
// ownership model at the head of packages/nitro-renderer/CLAUDE.md gives every
// GPU-backed resource exactly one owner with a named release path, and a Container
// handed to `renderer.render` acquires one. `AbstractRenderer.render` calls
// `options.container.enableRenderGroup()`; `Container.enableRenderGroup` takes a
// RenderGroup from `BigPool` and nothing ever returns it; `BatcherPipe` then keys
// `_batchersByInstructionSet` by that group's `instructionSet.uid` and never prunes,
// so the retained batcher's GPU-backed geometry buffers outlive the Container. A
// throwaway per page mint would strand up to MAX_PAGES of those with no release path.
// One module-level tree, reused by every mint, holds exactly one. It is empty and
// stays empty: the clear is `clear: true` against the page, so there is nothing to
// draw. Same shape as `StageAvatarRasterHost`'s persistent compose wrapper.
const PAGE_CLEAR_TREE = new Container();

/**
 * The production page factory, built once per arena GENERATION so that its
 * mint-failure latch is scoped to the device the failure belongs to.
 *
 * `autoGarbageCollect: false` and `antialias: false` are stated rather than inherited
 * from TextureSource.defaultOptions (pixi's own TexturePool states them the same way):
 * both are load-bearing here and a default is not a guarantee. All three options are
 * asserted end to end in AvatarRasterHost.test.ts ("leaseFrame mints a real page"),
 * against this factory and not an injected stub — the hooks seam exists for the
 * allocator tests, and a constraint only a comment states is a constraint nothing
 * enforces. A fourth constraint has no option to state it and so is stated here: no
 * atlas compose may contain a STENCIL MASK. `RenderTargetSystem.ensureDepthStencil`
 * flips the target's `_stencil` on the first mask push and `RenderTarget.
 * ensureDepthStencilTexture` then attaches a full-page depth24plus-stencil8 texture —
 * permanently, for a page that outlives every frame on it, doubling the page while
 * `stats.bytes` (pages x 2048 x 2048 x 4) cannot see it. Today's compose uses a filter
 * and no mask.
 *
 * The one-time clear routes through TextureUtils.writeToTexture — the atlas is
 * deliberately NOT a renderer-submit owner, so every submit it causes is tallied in an
 * owner file.
 *
 * The device check reads the SAME module slot the clear submits through
 * (`writeToTexture` -> `RequireRenderer`), and that is the point: one source of truth
 * for "is there a device", so the check and the submit cannot disagree. Taking the
 * device from `GpuService._renderer` instead would create the disagreement rather than
 * remove it — `_renderer` is null for the whole window between `PrepareRenderer` and
 * `GpuService.init`, and again from the first line of `restart` until `ReleaseRenderer`
 * runs, while the clear would keep reading the module slot. The check is a cheap
 * pre-filter on the same fact, not a second authority: without it a dead device would
 * mint and destroy a 16.78 MB RenderTexture on every canonical lease, at compose rate.
 * AvatarRasterHost.test.ts pins that no page is even attempted headless.
 *
 * This is why the factory returns `Texture | undefined`: `RequireRenderer` throws while
 * `GetRenderer()` is undefined — the whole window after a failed restart
 * (`ReleaseRenderer` empties the module slot), and every headless/imager path. That
 * throw would otherwise escape `lease` into every socket-driven avatar repaint, where
 * the pre-atlas behaviour is deliberately silent (`TextureArena.lease` needs no
 * renderer and `StageAvatarRasterHost.render` no-ops with "headless (no renderer):
 * skip"). A spill preserves exactly that tolerance.
 */
const createPageFactory = (): AtlasPageFactory => {
    // A live-but-FAILING device is the one case the renderer check above cannot catch,
    // and retrying it is expensive in a way no counter shows: mint 16.78 MB, clear
    // throws, destroy 16.78 MB, spill — on every canonical lease, at compose rate, for
    // as long as the device stays sick. One failure latches the factory off; the latch
    // dies with the generation, because `invalidateAll` builds a new factory for the
    // replacement device.
    let latched = false;

    return size => {
        if (latched || !GetRenderer()) return undefined;

        const page = RenderTexture.create({
            width: size,
            height: size,
            resolution: 1,
            antialias: false,
            autoGarbageCollect: false,
        });

        try {
            return TextureUtils.writeToTexture(PAGE_CLEAR_TREE, page, true);
        } catch {
            // `lease` is a total function or it is nothing — the caller's
            // `atlas.lease(w, h) ?? arena.lease(w, h)` sits under every socket-driven
            // avatar repaint, and `??` cannot catch a throw. Silent for the same reason
            // the device-less branch is: `stats().spillsNoDevice` is the signal, and a
            // log here would fire on the first lease of every sick generation.
            latched = true;

            TextureUtils.destroyTexture(page);

            return undefined;
        }
    };
};
