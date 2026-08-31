import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Renderer, Texture } from 'pixi.js';

import { isAtlasSlotTexture } from '../../utils/AtlasSlotBrand';
import type { PrepareRendererOptions } from '../../utils/GetRenderer';
import { PrepareRenderer, ReleaseRenderer } from '../../utils/GetRenderer';
import { TextureUtils } from '../../utils/TextureUtils';
import type { AtlasClassStats, AtlasStats } from './AtlasArena';
import { AtlasArena } from './AtlasArena';
import { BatchDrawTally } from './BatchDrawTally';
import { BatchGroupCacheControl } from './BatchGroupCacheControl';
import { ReclaimQueue } from './ReclaimQueue';
import { TextureArena } from './TextureArena';
import { TextureLease } from './TextureLease';

// the service's own three numbers; NitroStage.getGpuStats spreads them into the
// full GpuStats observability surface. `leases` deliberately counts atlas slots
// beside arena textures and wraps: it is "live composed targets", and letting the
// avatar workload migrate into the atlas silently drop out of it would read as a
// leak fix that never happened. Slot bytes are reported under `atlas.bytes`, never
// under `arenaBytes` — a page is charged once, not per slot.
export type GpuServiceStats = {
    leases: number;
    arenaBytes: number;
    errorCount: number;
};

// minimal structural WebGPU device surface; @webgpu/types are not ambient in this tsconfig
type GpuDeviceLike = {
    lost?: Promise<unknown>;
    destroy?: () => void;
    addEventListener?: (
        type: string,
        cb: (event: { error?: { message?: string } }) => void,
    ) => void;
};

// wiring supplied by NitroStage: it owns the host element, frame driver and event emitter
export type GpuServiceWiring = {
    getInitOptions: () => PrepareRendererOptions;
    pauseFrames: () => void;
    resumeFrames: () => void;
    swapCanvas: (renderer: Renderer) => void;
    emitDeviceLost: () => void;
    emitDeviceRestored: () => void;
    shouldAutoRestart: () => boolean;
};

// Owns renderer access, the texture arena and the reclaim queue for the stage core.
export class GpuService {
    private _reclaim = new ReclaimQueue();
    private _arena = new TextureArena(this._reclaim);
    private _atlas = new AtlasArena(this._reclaim);
    private _renderer: Renderer | null = null;
    private _wiring: GpuServiceWiring | null = null;
    private _lostCallbacks = new Set<() => void>();
    private _validationCallbacks = new Set<(message: string) => void>();
    private _errorCount = 0;
    private _wrappedLeases = 0;
    private _deviceEpoch = 0;
    private _restarting = false;
    private _restartAttempts = 0;
    private _restartRetryTimer: ReturnType<typeof setTimeout> | undefined = undefined;

    public init(renderer: Renderer, wiring?: GpuServiceWiring): void {
        this._renderer = renderer;

        if (wiring) this._wiring = wiring;

        this.adoptRenderer(renderer);
    }

    public get renderer(): Renderer | null {
        return this._renderer;
    }

    public get stats(): GpuServiceStats {
        return {
            leases:
                this._arena.leaseCount + this._atlas.slotsLive + this._wrappedLeases,
            arenaBytes: this._arena.bytes,
            errorCount: this._errorCount,
        };
    }

    public get atlasStats(): AtlasStats {
        return this._atlas.stats;
    }

    /**
     * Per-class atlas occupancy. Separate from `atlasStats` because it allocates one
     * entry per canonical class and the roll-up above must stay cheap enough for a
     * per-frame reader; `NitroStage.getGpuStats` calls this once per overlay poll.
     * The acceptance number step 8 reads is max over classes of `used / size` — the
     * global `slotsFree` cannot answer it, because at the cap a starving class sits
     * beside thousands of free cells belonging to another.
     */
    public atlasClassStats(): AtlasClassStats[] {
        return this._atlas.classStats();
    }

    public lease(width: number, height: number): TextureLease {
        return this._arena.lease(width, height);
    }

    /**
     * The avatar-compose entry point: an `AtlasArena` slot for one of the seven
     * canonical avatar frame sizes, else a `TextureArena` texture. Total by
     * construction — `AtlasArena.lease` returns `undefined` (never throws) for a
     * non-canonical size, at the page cap, and for the whole restart window where no
     * device exists to mint a page on, and `??` cannot catch a throw. Every one of
     * those spills is correct, just without the batch-identity collapse.
     */
    public leaseAvatarTarget(width: number, height: number): TextureLease {
        return this._atlas.lease(width, height) ?? this._arena.lease(width, height);
    }

    /**
     * True for a texture that is a sub-rect of a shared atlas page. Callers that
     * reason about texture *identity* need this: on a page, `texture.source` names the
     * page and therefore ~300 unrelated avatars, so source-keyed logic aliases.
     */
    public isAtlasSlot(texture: Texture | undefined | null): boolean {
        return isAtlasSlotTexture(texture);
    }

    // wraps an externally created texture; final release funnels through the reclaim queue
    public wrap(texture: Texture, onFree?: () => void): TextureLease {
        const arena = this._arena;
        const generation = arena.generation;

        this._wrappedLeases++;

        return new TextureLease(
            texture,
            {
                get generation(): number {
                    return arena.generation;
                },
                handleFinalRelease: () => {
                    this._wrappedLeases--;

                    // stale generation: the device owning this texture is gone, nothing to destroy
                    if (generation !== arena.generation) return;

                    this._reclaim.add(() => {
                        if (onFree) onFree();
                        else TextureUtils.destroyTexture(texture);
                    });
                },
            },
            generation,
        );
    }

    // defer destruction of any GPU-holding object to the next frame's flush
    public reclaim(target: { destroy: () => void }): void {
        this._reclaim.add(() => target.destroy());
    }

    // deferred destroy of a throwaway scene tree; textures stay untouched (shared/leased)
    public reclaimTree(target: {
        destroy: (options?: { children?: boolean }) => void;
    }): void {
        this._reclaim.add(() => target.destroy({ children: true }));
    }

    public onDeviceLost(cb: () => void): () => void {
        this._lostCallbacks.add(cb);

        return () => this._lostCallbacks.delete(cb);
    }

    public onValidationError(cb: (message: string) => void): () => void {
        this._validationCallbacks.add(cb);

        return () => this._validationCallbacks.delete(cb);
    }

    // called by FrameDriver as the last frame phase; idle eviction runs inside the flush
    public flushFrame(): void {
        // both idle policies run in the reclaim phase and queue their destroys, so the
        // work lands on the NEXT flush. The atlas's window is longer than the arena's
        // (a page is 16.78 MB against a per-frame target's kilobytes) but the shape is
        // deliberately identical — one idle policy, not two.
        this._atlas.evictIdlePages();
        this._arena.evictIdle();
        this._reclaim.flush();
        // LRU-evicted batch bind groups deferred two flushes (GpuBatchAdaptor
        // caches batch.bindGroup across frames) die here, matching reclaim cadence
        BatchGroupCacheControl.flushGraveyard();
    }

    public async restart(): Promise<void> {
        if (this._restarting || !this._wiring) return;

        this._restarting = true;

        let canvas: HTMLCanvasElement | undefined;

        try {
            // THE ORDER OF THESE THREE LINES AGAINST destroyRenderer BELOW IS THE ONLY
            // THING THAT MAKES THE RETIRES SAFE. Neither invalidateAll issues a GPU
            // destroy of its own, but neither one merely drops references either: a
            // Texture still parked on a sprite outlives the device, and dropping the
            // arena's last reference to it is exactly what resurrects the full texture
            // — a whole 16 MiB page, for the atlas — on the NEW device. So both retire
            // their outstanding views through TextureUtils.retireLostTexture, which
            // shrinks the source to 1x1, and pixi turns that resize into
            // `gpuData.destroy()` on a device that, on the uncapturederror path, is
            // still working. pauseFrames() therefore comes FIRST (nothing can draw
            // inside the window) and destroyRenderer strictly AFTER (its
            // BatchGroupCacheControl.clear() evicts the groups still referencing the
            // shrunken sources). retireLostTexture carries the pixi citations; the
            // ordering is pinned by GpuRestart.test.ts's 'retires the atlas inside the
            // paused window, before the batch-group clear'.
            this._wiring.pauseFrames();
            this._arena.invalidateAll();
            this._atlas.invalidateAll();

            // Destroy BEFORE creating the replacement. The old renderer's
            // SchedulerSystem sits on the static Ticker.system and its EventSystem
            // holds capture listeners on document/window — page-lifetime GC roots
            // that would pin the entire old renderer graph (managed-texture hash
            // included) forever. Order matters: EventsTicker is a pixi module
            // singleton, so the old EventSystem must die before the new one's
            // constructor re-initializes it.
            const previous = this._renderer;

            this._renderer = null;

            if (previous) this.destroyRenderer(previous);

            // Fresh canvas per attempt, never reused across attempts: a canvas whose
            // WebGPU context was configured against a device that then died cannot be
            // reconfigured (pixi only configures when the context is null), and the
            // release below keeps a failed attempt from leaking one canvas per retry.
            canvas = document.createElement('canvas');

            // PrepareRenderer (not bare autoDetectRenderer) so GetRenderer() stays coherent
            const renderer = await PrepareRenderer({
                ...this._wiring.getInitOptions(),
                canvas,
                skipEvents: false,
            });

            this._renderer = renderer;
            this._restartAttempts = 0;

            this.clearRestartRetry();
            this._wiring.swapCanvas(renderer);
            this.adoptRenderer(renderer);
            this._wiring.resumeFrames();
            this._wiring.emitDeviceRestored();
        } catch (error) {
            // Frames stay paused — there is no renderer to draw with — but the
            // FrameDriver's stall pump keeps the reclaim queue draining while
            // socket-driven disposals continue, and the retry below is the only
            // path back to a live device. Returning without either would stall
            // reclamation forever.
            NitroLogger.error('GpuService: renderer restart failed, retrying', error);

            if (canvas) TextureUtils.releaseCanvas(canvas);

            this.scheduleRestartRetry();
        } finally {
            this._restarting = false;
        }
    }

    // Page-lifetime pins are unhooked first: a GPU-side teardown throwing on a lost
    // device aborts pixi's destroy runner mid-loop, which must not strand the ticker
    // task or the document listeners. Shared TextureSources survive renderer.destroy
    // (the managed hash only drops per-renderer GPU data), so asset textures are safe.
    private destroyRenderer(previous: Renderer): void {
        const scheduler = (
            previous as unknown as { scheduler?: { destroy: () => void } }
        ).scheduler;

        try {
            scheduler?.destroy();
        } catch {
            // already detached
        }

        try {
            previous.events?.destroy();
        } catch {
            // already detached
        }

        let destroyThrew = false;

        try {
            previous.destroy();
        } catch {
            // lost device: GPU-side teardown is moot, the JS pins above are gone
            destroyThrew = true;
        }

        // pixi's destroy runner walks its list in reverse, so a throw above aborts it
        // before the view teardown ran: hand-destroy the view texture so the
        // module-level canvasCache 'destroy' eviction the runner skipped still fires
        if (destroyThrew) {
            try {
                TextureUtils.destroyTexture(
                    (previous as unknown as { view?: { texture?: Texture } }).view
                        ?.texture,
                );
            } catch {
                // dead device: the JS-side eviction is best-effort here
            }
        }

        // unconfigure the old canvas context so no configured context survives its
        // device; a configured-but-dead context would poison any later reuse
        try {
            (
                previous.canvas as unknown as {
                    getContext?: (
                        contextId: string,
                    ) => { unconfigure?: () => void } | null;
                }
            )
                ?.getContext?.('webgpu')
                ?.unconfigure?.();
        } catch {
            // canvas already detached from the destroyed renderer
        }

        // spec-guaranteed to free every device allocation regardless of stranded JS
        // wrappers — the one release path that cannot be defeated by a leaked object
        try {
            (
                previous as unknown as { gpu?: { device?: GpuDeviceLike } }
            ).gpu?.device?.destroy?.();
        } catch {
            // device already lost
        }

        // module state must not cross devices: the patched batcher's bind-group
        // cache holds groups of THIS device, destroyed immediately (no graveyard —
        // there is no next flush for a dead device's groups to be held for)
        BatchGroupCacheControl.clear();

        ReleaseRenderer(previous);
    }

    private scheduleRestartRetry(): void {
        if (!this._wiring?.shouldAutoRestart()) return;

        const delay = Math.min(30000, 1000 * 2 ** Math.min(this._restartAttempts, 5));

        this._restartAttempts++;

        this.clearRestartRetry();

        this._restartRetryTimer = setTimeout(() => {
            this._restartRetryTimer = undefined;

            void this.restart();
        }, delay);
    }

    private clearRestartRetry(): void {
        if (this._restartRetryTimer === undefined) return;

        clearTimeout(this._restartRetryTimer);

        this._restartRetryTimer = undefined;
    }

    /**
     * Everything this service does to a renderer it takes ownership of, in ONE place
     * because there are two adoption sites — `init` at boot and `restart` after a
     * device replacement — and an instrument installed at only one of them reads
     * healthy for the whole post-restart session while measuring nothing. The tap is
     * idempotent per renderer, so calling this twice on one object is a no-op.
     */
    private adoptRenderer(renderer: Renderer): void {
        BatchDrawTally.attach(renderer);
        this.registerDeviceHandlers(renderer);
    }

    private registerDeviceHandlers(renderer: Renderer): void {
        const device = (renderer as unknown as { gpu?: { device?: GpuDeviceLike } }).gpu
            ?.device;

        if (!device) return;

        // epoch guard: handlers of a replaced device must never fire into the new one
        const epoch = ++this._deviceEpoch;

        void device.lost?.then(() => {
            if (epoch !== this._deviceEpoch) return;

            this.handleDeviceLost();
        });

        device.addEventListener?.('uncapturederror', event => {
            if (epoch !== this._deviceEpoch) return;

            this._errorCount++;

            const message = event?.error?.message ?? 'unknown GPU error';

            for (const cb of this._validationCallbacks) cb(message);
        });
    }

    private handleDeviceLost(): void {
        for (const cb of this._lostCallbacks) cb();

        this._wiring?.emitDeviceLost();

        if (this._wiring?.shouldAutoRestart()) void this.restart();
    }
}
