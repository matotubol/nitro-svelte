// Camera facade: zoom scale + pan offset + tile<->screen mapping. Changing scale
// re-projects the room and re-rasterizes every plane; offsets are canvas pixels.
export type RoomCameraDelegate = {
    getScale(): number;
    setScale(scale: number): void;
    getOffset(): { x: number; y: number };
    setOffset(x: number, y: number): void;
    centerOnTile(x: number, y: number, z: number): void;
    // how much of the canvas's bottom edge UI covers; centring aims at what is left
    setInsetBottom(px: number): void;
    // undefined once the user pans manually (setOffset clears the target)
    getTarget(): { x: number; y: number; z: number } | undefined;
    getViewport(): { width: number; height: number } | undefined;
    screenToTile(projX: number, projY: number): { x: number; y: number; z: number } | undefined;
    tileToScreen(x: number, y: number, z: number): { x: number; y: number };
};

export const ROOM_SCALE_ZOOMED_IN = 64;
export const ROOM_SCALE_ZOOMED_OUT = 32;

export class RoomCamera {
    private _delegate: RoomCameraDelegate;

    constructor(delegate: RoomCameraDelegate) {
        this._delegate = delegate;
    }

    public get scale(): number {
        return this._delegate.getScale();
    }

    // 64 = zoomed in, 32 = zoomed out; changing scale re-rasterizes every plane
    public setScale(scale: number): void {
        this._delegate.setScale(scale);
    }

    // scale change keeping the given canvas point stationary (projection is scale-linear)
    public setScaleAnchored(scale: number, anchorX?: number, anchorY?: number): void {
        const previous = this.scale;

        if (scale === previous) return;

        const viewport = this._delegate.getViewport();
        const ax = anchorX ?? ((viewport?.width ?? 0) / 2);
        const ay = anchorY ?? ((viewport?.height ?? 0) / 2);
        const offset = this.offset;
        const ratio = scale / previous;
        const nx = Math.round(ax - ((ax - offset.x) * ratio));
        const ny = Math.round(ay - ((ay - offset.y) * ratio));

        this._delegate.setScale(scale);
        this._delegate.setOffset(nx, ny);
    }

    public get isZoomedIn(): boolean {
        return this.scale >= ROOM_SCALE_ZOOMED_IN;
    }

    public zoomIn(anchorX?: number, anchorY?: number): void {
        this.setScaleAnchored(ROOM_SCALE_ZOOMED_IN, anchorX, anchorY);
    }

    public zoomOut(anchorX?: number, anchorY?: number): void {
        this.setScaleAnchored(ROOM_SCALE_ZOOMED_OUT, anchorX, anchorY);
    }

    public toggleZoom(anchorX?: number, anchorY?: number): void {
        if (this.isZoomedIn) this.zoomOut(anchorX, anchorY);
        else this.zoomIn(anchorX, anchorY);
    }

    public get offset(): { x: number; y: number } {
        return this._delegate.getOffset();
    }

    public setOffset(x: number, y: number): void {
        this._delegate.setOffset(x, y);
    }

    public panBy(dx: number, dy: number): void {
        const offset = this.offset;

        this._delegate.setOffset(offset.x + dx, offset.y + dy);
    }

    public centerOnTile(x: number, y: number, z: number): void {
        this._delegate.centerOnTile(x, y, z);
    }

    // an overlay band along the bottom: the auto-centred tile moves up to stay in view
    public setInsetBottom(px: number): void {
        this._delegate.setInsetBottom(px);
    }

    // the tile the camera is auto-centered on; undefined after a manual pan
    public get target(): { x: number; y: number; z: number } | undefined {
        return this._delegate.getTarget();
    }

    public get viewport(): { width: number; height: number } | undefined {
        return this._delegate.getViewport();
    }

    // canvas point -> floor tile (geometric plane cast); undefined off the floor
    public screenToTile(canvasX: number, canvasY: number): { x: number; y: number; z: number } | undefined {
        const offset = this.offset;

        return this._delegate.screenToTile(canvasX - offset.x, canvasY - offset.y);
    }

    // tile -> canvas point
    public tileToScreen(x: number, y: number, z: number): { x: number; y: number } {
        const point = this._delegate.tileToScreen(x, y, z);
        const offset = this.offset;

        return { x: point.x + offset.x, y: point.y + offset.y };
    }
}
