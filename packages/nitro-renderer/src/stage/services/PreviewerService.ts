import { RoomId, Vector3d } from '@nitrodevco/nitro-api';
import type { Container } from 'pixi.js';
import { getCanvasTexture } from 'pixi.js';

import { TextureUtils } from '../../utils';
import { SubmitTally } from '../../utils/SubmitTally';
import { FrameClock } from '../frame/FrameClock';
import type { FrameHook } from '../frame/FrameDriver';
import type { GpuService } from '../gpu/GpuService';
import type { RoomCamera } from '../room/RoomCamera';
import type { RoomEventBus } from '../room/RoomEventBus';
import type { RoomObjectApi, RoomStage } from '../room/RoomStage';
import type { RoomUpdateFacade } from '../room/RoomUpdateFacade';

// legacy useRoomPreviewer fixed 7x7 room + preview plane types ('110'/'99999'/'1')
const PREVIEW_MAP_SIZE = 7;
const PREVIEW_FLOOR_TYPE = '110';
const PREVIEW_WALL_TYPE = '99999';
const PREVIEW_LANDSCAPE_TYPE = '1';
// legacy geometry.adjustLocation anchor: tile (2,2,0) projects to the canvas center
const PREVIEW_ANCHOR = { x: 2, y: 2, z: 0 };

const buildPreviewModel = (size: number): string => {
    const width = size + 2;
    const rows: string[] = ['x'.repeat(width)];

    for (let i = 0; i < size; i++) rows.push(`x${'0'.repeat(size)}x`);

    rows.push('x'.repeat(width));

    return rows.join('\r');
};

export type PreviewCreateOptions = { roomId: number; width: number; height: number };

// swappable so tests run without a canvas/renderer
export type PreviewBlitBackend = {
    blit(scene: Container, canvas: HTMLCanvasElement): void;
    release(canvas: HTMLCanvasElement): void;
};

// port of TextureUtils.renderToCanvas: render straight into the canvas-backed texture
class GpuPreviewBlitBackend implements PreviewBlitBackend {
    private _gpu: GpuService;

    constructor(gpu: GpuService) {
        this._gpu = gpu;
    }

    public blit(scene: Container, canvas: HTMLCanvasElement): void {
        const renderer = this._gpu.renderer;

        if (!renderer) return;

        // transparent: preview canvases sit over UI; opaque alphaMode reads back black
        const target = getCanvasTexture(canvas, { transparent: true });
        const width = Math.max(1, canvas.width);
        const height = Math.max(1, canvas.height);

        if (target.source.pixelWidth !== width || target.source.pixelHeight !== height)
            target.source.resize(width, height, 1);

        SubmitTally.note();
        renderer.render({ container: scene, target, clear: true });
    }

    public release(canvas: HTMLCanvasElement): void {
        // canvas texture destroy funnels through the reclaim queue like every GPU free
        this._gpu.reclaim({ destroy: () => TextureUtils.releaseCanvas(canvas) });
    }
}

export type PreviewerDeps = {
    gpu: GpuService;
    // NitroStage registry stays the single owner; ids live in the previewer namespace
    createRoom: (roomId: number) => RoomStage;
    blitter?: PreviewBlitBackend;
};

export type PreviewScreenBounds = {
    x: number;
    y: number;
    width: number;
    height: number;
};

// One live preview: a detached RoomStage rendered into a bound 2D canvas on dirty frames.
// The handle owns the scene world transform (zoom/offset/anchor) — RoomStage camera
// centering is overridden every frame, exactly like the legacy canvas screenOffset.
export class PreviewRoomHandle {
    public readonly room: RoomStage;

    private _width: number;
    private _height: number;
    private _zoom = 1;
    private _offsetX = 0;
    private _offsetY = 0;
    private _anchor = { ...PREVIEW_ANCHOR };
    private _canvas: HTMLCanvasElement | null = null;
    private _blitter: PreviewBlitBackend;
    private _beforeRender = new Set<(time: number) => void>();
    private _paused = false;
    private _dirty = true;
    private _lastStamp = NaN;
    // stamp sums are O(objects); checked at the animation cadence, not the tick rate
    private _stampCheckAt = Number.NEGATIVE_INFINITY;
    // anchor projection memo: getScreenPoint allocates, so recompute only on epoch moves
    private _anchorScreen = { x: 0, y: 0 };
    private _anchorUpdateId = -1;
    private _disposed = false;
    private _onDispose: (handle: PreviewRoomHandle) => void;

    constructor(
        room: RoomStage,
        blitter: PreviewBlitBackend,
        width: number,
        height: number,
        onDispose: (handle: PreviewRoomHandle) => void,
    ) {
        this.room = room;
        this._blitter = blitter;
        this._width = Math.max(1, width);
        this._height = Math.max(1, height);
        this._onDispose = onDispose;

        // rebuildPlanes re-centers via RoomStage camera; the preview transform must win
        room.events.on('initialized', () => this.applyTransform());

        this.applyTransform();
    }

    // ------------------------------------------------------------------
    // RoomStageHandle mirror
    // ------------------------------------------------------------------

    public get objects(): RoomObjectApi {
        return this.room.objects;
    }

    public get update(): RoomUpdateFacade {
        return this.room.update;
    }

    public get events(): RoomEventBus {
        return this.room.events;
    }

    public get camera(): RoomCamera {
        return this.room.camera;
    }

    // ------------------------------------------------------------------
    // preview surface
    // ------------------------------------------------------------------

    public get disposed(): boolean {
        return this._disposed;
    }

    public get width(): number {
        return this._width;
    }

    public get height(): number {
        return this._height;
    }

    public bindCanvas(canvas: HTMLCanvasElement): void {
        if (this._canvas === canvas) return;

        if (this._canvas) this._blitter.release(this._canvas);

        this._canvas = canvas;
        this._dirty = true;
    }

    public unbindCanvas(): void {
        if (!this._canvas) return;

        this._blitter.release(this._canvas);

        this._canvas = null;
    }

    public resize(width: number, height: number): void {
        width = Math.max(1, Math.floor(width));
        height = Math.max(1, Math.floor(height));

        if (width === this._width && height === this._height) return;

        this._width = width;
        this._height = height;

        this.applyTransform();

        this._dirty = true;
    }

    public setPaused(paused: boolean): void {
        this._paused = paused;
        this.room.setLandscapeAnimationPaused(paused);

        if (!paused) this._dirty = true;
    }

    public get paused(): boolean {
        return this._paused;
    }

    // legacy canvas.setScale analog: whole-scene zoom, geometry scale stays 64
    public get zoom(): number {
        return this._zoom;
    }

    public setZoom(zoom: number): void {
        if (zoom === this._zoom) return;

        this._zoom = zoom;

        this.applyTransform();

        this._dirty = true;
    }

    // legacy screenOffsetX/Y analog: pan applied AFTER zoom, in canvas pixels
    public getCanvasOffset(): { x: number; y: number } {
        return { x: this._offsetX, y: this._offsetY };
    }

    public setCanvasOffset(x: number, y: number): boolean {
        x = ~~x;
        y = ~~y;

        if (x === this._offsetX && y === this._offsetY) return false;

        this._offsetX = x;
        this._offsetY = y;

        this.applyTransform();

        this._dirty = true;

        return true;
    }

    // legacy geometry.adjustLocation: this tile sits at canvas center + offset
    public setAnchor(x: number, y: number, z: number): void {
        this._anchor = { x, y, z };
        this._anchorUpdateId = -1;

        this.applyTransform();

        this._dirty = true;
    }

    // port of Room.getRoomObjectBoundingRectangle: canvas-space AABB incl. zoom + offset
    public getObjectBounds(
        objectId: number,
        category: number,
    ): PreviewScreenBounds | undefined {
        const handle = this.room.objects.get(category, objectId);
        const bounds = handle?.screenBounds();

        if (!handle || !bounds) return undefined;

        const world = this.room.scene.world;

        return {
            x: (bounds.x - world.position.x) * this._zoom + world.position.x,
            y: (bounds.y - world.position.y) * this._zoom + world.position.y,
            width: bounds.width * this._zoom,
            height: bounds.height * this._zoom,
        };
    }

    // per-frame policy slot (auto state change, framing); runs before the dirty check
    public onBeforeRender(cb: (time: number) => void): () => void {
        this._beforeRender.add(cb);

        return () => this._beforeRender.delete(cb);
    }

    public markDirty(): void {
        this._dirty = true;
    }

    // Device loss: a surviving CanvasSource keeps its _gpuContext configured against
    // the dead device, and pixi only configures a context when it is null — so the
    // cached canvas texture must die now (device gone: immediate, not via reclaim).
    // The canvas stays bound; the next dirty blit re-creates a fresh CanvasSource.
    public handleDeviceLost(): void {
        if (!this._canvas) return;

        TextureUtils.releaseCanvas(this._canvas);

        this._dirty = true;
    }

    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;

        this.unbindCanvas();
        this._beforeRender.clear();
        this._onDispose(this);
        this.room.dispose();
    }

    // world transform: scene (0,0) is the projected anchor; canvas center + pan on top
    private applyTransform(): void {
        const geometry = this.room.geometry;

        // runs every frame; the projection alloc only happens when the epoch moved
        if (geometry.updateId !== this._anchorUpdateId) {
            this._anchorUpdateId = geometry.updateId;

            const anchor = geometry.getScreenPoint(
                new Vector3d(this._anchor.x, this._anchor.y, this._anchor.z),
            );

            this._anchorScreen.x = anchor.x;
            this._anchorScreen.y = anchor.y;
        }

        const world = this.room.scene.world;

        world.scale.set(this._zoom);
        world.position.set(
            Math.round(this._width / 2) +
                this._offsetX -
                this._anchorScreen.x * this._zoom,
            Math.round(this._height / 2) +
                this._offsetY -
                this._anchorScreen.y * this._zoom,
        );
    }

    // called by the service's render-phase hook; blit only when dirty or animating
    public frame(time: number): void {
        if (this._disposed) return;

        // registry re-created the same preview id underneath us: this handle is dead
        if (this.room.disposed) {
            this.dispose();

            return;
        }

        if (this._paused) return;

        for (const cb of this._beforeRender) cb(time);

        // the transform must win over any RoomStage camera write this frame
        this.applyTransform();

        if (!this._canvas) return;

        // stamp check at the animation cadence — sprite animation only steps at 24fps;
        // explicit changes set _dirty and blit the same frame regardless of the window
        if (
            !this._dirty &&
            time - this._stampCheckAt < FrameClock.ANIMATION_INTERVAL_MS
        )
            return;

        this._stampCheckAt = time;

        const stamp = this.room.visualStamp();

        if (!this._dirty && stamp === this._lastStamp) return;

        this._dirty = false;
        this._lastStamp = stamp;

        this._blitter.blit(this.room.scene.container, this._canvas);
    }
}

// Owns all live previews; its render hook runs BEFORE the main stage render so the
// main render leaves renderer.lastObjectRendered pointing at the active room (Picker).
export class PreviewerService {
    private _deps: PreviewerDeps;
    private _blitter: PreviewBlitBackend;
    private _handles = new Set<PreviewRoomHandle>();
    private _hook: FrameHook;

    constructor(deps: PreviewerDeps) {
        this._deps = deps;
        this._blitter = deps.blitter ?? new GpuPreviewBlitBackend(deps.gpu);
        this._hook = clock => this.renderAll(clock);
    }

    // NitroStage pushes this into the render phase ahead of its own render hook
    public get renderHook(): FrameHook {
        return this._hook;
    }

    public get liveCount(): number {
        return this._handles.size;
    }

    // wired to GpuService.onDeviceLost by NitroStage.init
    public handleDeviceLost(): void {
        for (const handle of this._handles) handle.handleDeviceLost();
    }

    public create(options: PreviewCreateOptions): PreviewRoomHandle {
        const room = this._deps.createRoom(RoomId.makeRoomPreviewerId(options.roomId));

        // legacy previewCanvas.setBackground(false): previews sit over UI, no black quad
        room.scene.setBackgroundVisible(false);
        room.parseFloorPlan(buildPreviewModel(PREVIEW_MAP_SIZE), -1);
        room.setPlaneTypes(
            PREVIEW_FLOOR_TYPE,
            PREVIEW_WALL_TYPE,
            PREVIEW_LANDSCAPE_TYPE,
        );

        const handle = new PreviewRoomHandle(
            room,
            this._blitter,
            options.width,
            options.height,
            h => this._handles.delete(h),
        );

        this._handles.add(handle);

        return handle;
    }

    private renderAll(clock: FrameClock): void {
        for (const handle of this._handles) handle.frame(clock.time);
    }
}
