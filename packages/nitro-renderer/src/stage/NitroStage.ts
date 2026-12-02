import { NitroLogger } from '@nitrodevco/nitro-api';
import type { AutoDetectOptions, Renderer } from 'pixi.js';
import { Container } from 'pixi.js';

import { GetAvatarRenderManager } from '../avatar/GetAvatarRenderManager';
import { ComposeTally } from '../avatar/host/ComposeTally';
import { SetAvatarRasterHost } from '../avatar/host/GetAvatarRasterHost';
import { PrepareRenderer } from '../utils/GetRenderer';
import { GetTicker } from '../utils/GetTicker';
import { IS_DEV } from '../utils/IsDev';
import { SubmitTally } from '../utils/SubmitTally';
import { TextureDeathAudit } from '../utils/TextureDeathAudit';
import { StageAvatarRasterHost } from './adapters/StageAvatarRasterHost';
import { getRendererConfig } from './config/RendererConfig';
import type { StageConfig, StageInitOptions } from './config/StageConfig';
import { DEFAULT_STAGE_CONFIG, resolveMaxFPS } from './config/StageConfig';
import { FrameDriver } from './frame/FrameDriver';
import type { AtlasClassStats, AtlasStats } from './gpu/AtlasArena';
import { BatchDrawTally } from './gpu/BatchDrawTally';
import { BatchGroupCacheControl } from './gpu/BatchGroupCacheControl';
import { GpuService } from './gpu/GpuService';
import { RoomStage } from './room/RoomStage';
import { PreviewerService } from './services/PreviewerService';
import { SnapshotService } from './services/SnapshotService';

export type StageEventName = 'frame' | 'device-lost' | 'device-restored';

/*
 * The in-app observability surface (assembled by NitroStage.getGpuStats — the
 * lowest package that owns every number). submits/composes are monotonic; the
 * overlay computes rates. sourceTombstones is pixi's own eviction debris, not
 * ours (see getGpuStats). atlas is AtlasArena's occupancy: pages/bytes are the
 * page budget (10 pages x 16 MiB), slotsLive/slotsFree the cell occupancy rolled
 * up over every class, and `classes` the per-class breakdown the roll-up cannot
 * substitute for — at the cap a starving class sits beside thousands of free cells
 * belonging to another, so the acceptance number is max over classes of used/size.
 * The two spill counters are split by CAUSE because they mean opposite things:
 * spillsAtCap is the page budget failing and must stay flat at steady state, while
 * spillsNoDevice moves on every device restart and is not a finding. invalidateAll
 * zeroes both, so a delta across polls can go negative there; pagesReclaimed is the
 * one atlas counter that survives a restart, because its whole job is to prove idle
 * page reclaim ran at all — flat `pages` alone is equally satisfied by a dead
 * reclaim path.
 *
 * batchDraws/frames are the perf pair, monotonic for the same reason
 * submits/composes are: the reader differences them. Delta batchDraws over delta
 * frames IS batches per frame — design §6's perf-regression gate ("overlay
 * batches/frame + frame time vs the step-5 baseline") and step-8 acceptance signal
 * (e), the only number the 16-sampler-slot cliff moves while every other counter
 * reads flat — and delta frames alone gives the frame rate the same row asks for
 * beside it. `frames` is `FrameDriver.clock.frame`, so it reads 0 before `init`
 * and stops climbing while the driver is paused (the device-restart window), which
 * is exactly when `batchDraws` stops climbing too.
 */
export type GpuStats = {
    leases: number;
    arenaBytes: number;
    errorCount: number;
    submits: number;
    composes: number;
    batchDraws: number;
    frames: number;
    batchBindGroups: {
        size: number;
        evictions: number;
        collisions: number;
        graveyard: number;
    };
    gpuBindGroupHash: { size: number; pruned: number };
    managedSources: number;
    sourceTombstones: number;
    atlas: AtlasStats & { classes: AtlasClassStats[] };
};

// dev-only console.warn tap: pixi's '[BindGroup] ... destroyed while still bound'
// warn is, post-H2, a TRUE positive for destroy-while-displayed — surface the
// texture death audit ring right beside it so the warn arrives with its trail.
// Installed once per page (module flag), never uninstalled: the wrapper delegates
// to the original warn, so it is behavior-transparent for every other message.
let bindGroupWarnHooked = false;

function installBindGroupWarnHook(): void {
    if (!IS_DEV || bindGroupWarnHooked || typeof console === 'undefined') return;

    bindGroupWarnHooked = true;

    const original = console.warn.bind(console);

    console.warn = (...args: unknown[]) => {
        original(...args);

        if (typeof args[0] === 'string' && args[0].includes('[BindGroup]')) {
            const dump = TextureDeathAudit.dump();

            if (dump) NitroLogger.error(`texture death audit:\n${dump}`);
        }
    };
}

// tiny typed emitter; the richer per-room event bus arrives in M1
class StageEventEmitter {
    private _listeners = new Map<StageEventName, Set<() => void>>();

    public on(name: StageEventName, cb: () => void): () => void {
        let set = this._listeners.get(name);

        if (!set) {
            set = new Set();

            this._listeners.set(name, set);
        }

        set.add(cb);

        return () => set.delete(cb);
    }

    public emit(name: StageEventName): void {
        const set = this._listeners.get(name);

        if (!set) return;

        for (const cb of set) {
            try {
                cb();
            } catch (err) {
                NitroLogger.error(err);
            }
        }
    }
}

// Singleton owner of the stage core: renderer boot, FrameDriver, GpuService, room registry.
export class NitroStage {
    private _config: StageConfig = { ...DEFAULT_STAGE_CONFIG };
    private _rendererOptions: Partial<AutoDetectOptions> = {};
    private _renderer: Renderer | null = null;
    private _canvas: HTMLCanvasElement | null = null;
    private _gpu = new GpuService();
    private _events = new StageEventEmitter();
    private _driver: FrameDriver | null = null;
    // the ONE Map<roomId, RoomStage>; the registry is the single owner of rooms
    private _rooms = new Map<number, RoomStage>();
    private _activeRoomId: number | null = null;
    // pixi root for the active room's SceneRoot; rendered once per frame
    private _root = new Container();
    private _host: HTMLElement | null = null;
    private _observer: ResizeObserver | null = null;
    private _hud: HTMLDivElement | null = null;
    private _hudNextUpdate = 0;
    private _lastSize = { width: 0, height: 0, resolution: 0 };
    private _initialized = false;
    private _lastGpuRecovery = 0;
    private _previewer: PreviewerService | null = null;
    private _snapshots: SnapshotService | null = null;
    // render-on-demand memo: dirty covers inputs with no stamp (resize/attach/restore)
    private _renderDirty = true;
    private _lastRenderedStamp = NaN;
    private _lastRenderedRoomId: number | null = null;

    public get gpu(): GpuService {
        return this._gpu;
    }

    public get events(): StageEventEmitter {
        return this._events;
    }

    public get previewer(): PreviewerService {
        if (!this._previewer)
            throw new Error('NitroStage.previewer: call init() first');

        return this._previewer;
    }

    public get snapshots(): SnapshotService {
        if (!this._snapshots)
            throw new Error('NitroStage.snapshots: call init() first');

        return this._snapshots;
    }

    public async init(options: StageInitOptions = {}): Promise<void> {
        if (this._initialized) return;

        this._initialized = true;

        const {
            maxFPS,
            rasterBudgetPerFrame,
            gpuAutoRestart,
            renderOnDemand,
            ...rendererOptions
        } = options;

        // 'fps.limit' config: absent/0 = uncapped (display refresh, 120Hz+ smooth pan);
        // N caps the shared ticker. Animations keep their own 24fps visualization gates.
        this._config.maxFPS = resolveMaxFPS(
            getRendererConfig<number>('fps.limit'),
            maxFPS,
        );
        if (rasterBudgetPerFrame !== undefined)
            this._config.rasterBudgetPerFrame = rasterBudgetPerFrame;
        if (gpuAutoRestart !== undefined) this._config.gpuAutoRestart = gpuAutoRestart;
        if (renderOnDemand !== undefined) this._config.renderOnDemand = renderOnDemand;
        if (rendererOptions.resolution !== undefined)
            this._config.resolution = rendererOptions.resolution;
        if (rendererOptions.backgroundAlpha !== undefined)
            this._config.backgroundAlpha = rendererOptions.backgroundAlpha;

        this._rendererOptions = {
            resolution: this._config.resolution,
            backgroundAlpha: this._config.backgroundAlpha,
            ...rendererOptions,
        };

        // skipEvents: false keeps pixi's federated event system alive for the Picker (M4)
        const renderer = await PrepareRenderer({
            ...this._rendererOptions,
            skipEvents: false,
        });

        this._renderer = renderer;
        this._canvas = renderer.canvas;

        GetTicker().maxFPS = this._config.maxFPS;

        this._driver = new FrameDriver(
            this._gpu,
            () => this.handleFrame(),
            this._config.rasterBudgetPerFrame,
        );

        this._previewer = new PreviewerService({
            gpu: this._gpu,
            createRoom: roomId => this.createRoom(roomId),
        });
        this._snapshots = new SnapshotService({
            gpu: this._gpu,
            raster: this._driver.raster,
        });

        // previews render FIRST: the main render must stay renderer.lastObjectRendered
        // (pixi's event root), or federated pointer events would hit-test a preview
        this._driver.renderHooks.push(this._previewer.renderHook);

        // render phase: the ONE full-stage render of the active room
        this._driver.renderHooks.push(() => this.renderStage());

        this._gpu.init(renderer, {
            getInitOptions: () => ({ ...this._rendererOptions }),
            pauseFrames: () => this._driver?.pause(),
            resumeFrames: () => this._driver?.resume(),
            swapCanvas: swapped => this.swapCanvas(swapped),
            emitDeviceLost: () => this._events.emit('device-lost'),
            emitDeviceRestored: () => this._events.emit('device-restored'),
            shouldAutoRestart: () => this._config.gpuAutoRestart,
        });

        // E2: avatar imaging leases its composed textures from the stage arena (and,
        // for the canonical avatar frame sizes, from the AtlasArena behind it).
        // ORDER IS LOAD-BEARING: this must run before any RoomStage constructs its
        // Picker, because Picker.attach wraps whatever host is installed at that moment
        // with the hitmask capture tap.
        //
        // The failure is a PERMANENT PICKING REGRESSION, not a silent fallback that
        // heals. AvatarImage captures `GetAvatarRasterHost()` at construction and keeps
        // it for life, so any avatar built before the tap is installed renders through
        // the untapped host forever: its frames are never captured, Picker's slot branch
        // refuses the source-keyed generic path (a page readback), and clicks in the
        // transparent corners of its 90x130 frame select it instead of falling through
        // to the tile or furni behind. The Picker tripwire in hitSprite is the loud
        // symptom, and it is the ONLY symptom — nothing else looks wrong.
        //
        // Unenforced by anything but this ordering: `init` is the only caller, and no
        // test constructs a RoomStage before it.
        SetAvatarRasterHost(new StageAvatarRasterHost(this._gpu));

        // device-loss coherence: preview canvas contexts are configured against the
        // dead device, and the shared composed-frame L2 holds only its textures
        const avatarManager = GetAvatarRenderManager();

        this._gpu.onDeviceLost(() => this._previewer?.handleDeviceLost());
        this._gpu.onDeviceLost(() => avatarManager.clearSharedComposedFrames());

        // H2 locator: name the owner BEFORE a destroy-while-displayed becomes a
        // device symptom — the probe walks every registered room's sprite records
        TextureDeathAudit.setDisplayedProbe(texture => {
            for (const room of this._rooms.values()) {
                const owner = room.findDisplayedTexture(texture);

                if (owner !== undefined) return `room ${room.id}: ${owner}`;
            }

            return undefined;
        });

        // a validation error is the other downstream symptom of a bad texture
        // death; the audit ring names the recent deaths beside it
        this._gpu.onValidationError(() => {
            const dump = TextureDeathAudit.dump();

            if (dump) NitroLogger.error(`texture death audit:\n${dump}`);
        });
        installBindGroupWarnHook();

        this._driver.start();

        // device restore invalidates every room's plane leases; they re-raster next frames
        this._events.on('device-restored', () => {
            this._renderDirty = true;

            for (const room of this._rooms.values()) room.invalidateGpu();
        });

        const hud = getRendererConfig<boolean | string>('renderer.debug.hud');
        const hudEnabled = hud === true || hud === 'true';

        // a silently-failed GPU submission (WebGPU validation/OOM, no JS throw) can leave
        // a plane's lease blank yet sealed clean; re-raster everything, throttled per burst
        this._gpu.onValidationError(message => {
            if (hudEnabled)
                NitroLogger.warn(`stage gpu error, re-rastering planes: ${message}`);

            // the presented frame may be blank even inside the re-raster throttle
            this._renderDirty = true;

            const now = performance.now();

            if (now - this._lastGpuRecovery < 3000) return;

            this._lastGpuRecovery = now;

            for (const room of this._rooms.values()) room.invalidateGpu();
        });

        if (hudEnabled) this.installHud();
    }

    public attach(host: HTMLElement): void {
        if (!this._canvas) throw new Error('NitroStage.attach: call init() first');

        this._host = host;

        // WebGPU canvases can present blank after a DOM reparent until the next submit
        this._renderDirty = true;

        host.appendChild(this._canvas);

        // ResizeObserver fires once on observe, giving the initial size
        this._observer = new ResizeObserver(entries => {
            const rect = entries[0]?.contentRect;

            if (!rect) return;

            this.resize(rect.width, rect.height, this._config.resolution);
        });

        this._observer.observe(host);
    }

    public detach(): void {
        this._observer?.disconnect();

        this._observer = null;

        if (this._canvas && this._host && this._canvas.parentElement === this._host)
            this._host.removeChild(this._canvas);

        this._host = null;
    }

    public resize(
        width: number,
        height: number,
        resolution: number = this._config.resolution,
    ): void {
        if (!this._renderer || !this._canvas) return;

        const w = Math.floor(width);
        const h = Math.floor(height);

        if (!w || !h) return;

        this._lastSize = { width: w, height: h, resolution };
        this._renderDirty = true;

        this._canvas.style.width = `${w}px`;
        this._canvas.style.height = `${h}px`;

        this._renderer.resize(w, h, resolution);
    }

    private groupBadgeSource?: (code: string) => Promise<HTMLCanvasElement | undefined>;
    public setGroupBadgeSource(
        source: (code: string) => Promise<HTMLCanvasElement | undefined>,
    ): () => void {
        this.groupBadgeSource = source;
        return () => {
            if (this.groupBadgeSource === source) this.groupBadgeSource = undefined;
        };
    }

    public createRoom(roomId: number): RoomStage {
        if (!this._driver) throw new Error('NitroStage.createRoom: call init() first');

        // same-id re-entry: the registry owns rooms, so the stale one dies here
        this._rooms.get(roomId)?.dispose();

        const room = new RoomStage(roomId, {
            gpu: this._gpu,
            driver: this._driver,
            badgeImageUrl: getRendererConfig<string>('badge.asset.url'),
            groupBadgeSource: code =>
                this.groupBadgeSource?.(code) ?? Promise.resolve(undefined),
            unregister: r => this.unregisterRoom(r),
        });

        this._rooms.set(roomId, room);

        return room;
    }

    public getRoom(roomId: number): RoomStage | undefined {
        return this._rooms.get(roomId);
    }

    public get activeRoom(): RoomStage | undefined {
        return this._activeRoomId === null
            ? undefined
            : this._rooms.get(this._activeRoomId);
    }

    public setActiveRoom(roomId: number | null): void {
        const current = this.activeRoom;

        if (current) current.scene.container.removeFromParent();

        this._activeRoomId = roomId;

        const next = this.activeRoom;

        if (next) this._root.addChild(next.scene.container);
    }

    private unregisterRoom(room: RoomStage): void {
        if (this._rooms.get(room.id) === room) this._rooms.delete(room.id);

        if (this._activeRoomId === room.id) this._activeRoomId = null;

        room.scene.container.removeFromParent();
    }

    // GpuService.restart hands us the fresh renderer; we own the host and sizing
    private swapCanvas(renderer: Renderer): void {
        const oldCanvas = this._canvas;

        this._renderer = renderer;
        this._canvas = renderer.canvas;

        if (this._host) {
            if (oldCanvas && oldCanvas.parentElement === this._host) oldCanvas.remove();

            this._host.appendChild(this._canvas);
        }

        if (this._lastSize.width)
            this.resize(
                this._lastSize.width,
                this._lastSize.height,
                this._lastSize.resolution,
            );

        this._renderDirty = true;
    }

    // submit only when a screen input moved: active room's frame stamp, active-room
    // identity, raster completions this tick, or a dirty (resize/attach/restore).
    // The lastObjectRendered check forces the first submit on any fresh renderer —
    // pixi's event system hit-tests from it, and only main-canvas renders set it,
    // so on skipped frames picking keeps reading the retained _root graph.
    private renderStage(): void {
        const renderer = this._renderer;
        const driver = this._driver;

        if (!renderer || !driver) return;

        const stamp = this.activeRoom?.frameStamp ?? 0;

        if (
            this._config.renderOnDemand &&
            !this._renderDirty &&
            this._activeRoomId === this._lastRenderedRoomId &&
            stamp === this._lastRenderedStamp &&
            driver.raster.lastFlushed === 0 &&
            renderer.lastObjectRendered === this._root
        )
            return;

        this._renderDirty = false;
        this._lastRenderedRoomId = this._activeRoomId;
        this._lastRenderedStamp = stamp;

        SubmitTally.note();
        renderer.render(this._root);
    }

    // dev/soak instrument: the patched-cache and hash-prune counters live on the
    // renderer's WebGPU systems, everything else on module counters — headless or
    // WebGL, the missing pieces read as zeros, never throw
    public getGpuStats(): GpuStats {
        // structural view: cacheStats exists only on the patched WebGPU
        // BindGroupSystem, the managed-texture hash only on the GL/GPU systems
        const renderer = this._renderer as unknown as {
            bindGroup?: { cacheStats: { size: number; pruned: number } };
            texture?: { _managedTextures?: { items: Record<number, unknown> } };
        } | null;

        // pixi's GCManagedHash nulls a slot on unload and only compacts the hash
        // once 10k nulls accumulate (GCSystem.runOnHash), while its public
        // managedTextures getter rebuilds an array over every slot — so reading
        // .length counted tombstones AND allocated per poll. Count the live
        // entries in place, and report the tombstones separately: they are what
        // eviction leaves behind, and their climb toward 10k is what steps the
        // cost of a GC pass.
        let managedSources = 0;
        let sourceTombstones = 0;

        const items = renderer?.texture?._managedTextures?.items;

        for (const key in items) {
            if (items[key]) managedSources++;
            else sourceTombstones++;
        }

        return {
            ...this._gpu.stats,
            submits: SubmitTally.count(),
            composes: ComposeTally.count(),
            // the batches/frame pair. `frames` comes from the driver's own clock
            // rather than a second counter here, so it is the same index every
            // frame-phase consumer already reads — and it is 0 before init, when
            // there is no driver and nothing has drawn.
            batchDraws: BatchDrawTally.count(),
            frames: this._driver?.clock.frame ?? 0,
            batchBindGroups: BatchGroupCacheControl.stats(),
            gpuBindGroupHash: renderer?.bindGroup?.cacheStats ?? {
                size: 0,
                pruned: 0,
            },
            managedSources,
            sourceTombstones,
            atlas: {
                ...this._gpu.atlasStats,
                classes: this._gpu.atlasClassStats(),
            },
        };
    }

    private handleFrame(): void {
        this._events.emit('frame');

        if (!this._hud) return;

        // debug HUD: DOM write + stats alloc at ~4Hz, not per tick (120Hz uncapped)
        const now = performance.now();

        if (now < this._hudNextUpdate) return;

        this._hudNextUpdate = now + 250;
        this._hud.textContent = `gpu errors: ${this._gpu.stats.errorCount}`;
    }

    private installHud(): void {
        if (this._hud || typeof document === 'undefined') return;

        const div = document.createElement('div');

        div.style.cssText =
            'position:absolute;top:4px;left:4px;z-index:9999;pointer-events:none;font:11px monospace;color:#0f0;background:rgba(0,0,0,.6);padding:2px 6px;';
        div.textContent = 'gpu errors: 0';

        document.body.appendChild(div);

        this._hud = div;
    }
}
