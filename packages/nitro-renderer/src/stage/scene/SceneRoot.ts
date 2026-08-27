import { Container, Rectangle, RenderLayer, Sprite, Texture } from 'pixi.js';

// Per-room scene graph: [background quad, world[planeLayer, objectLayer, cursorLayer,
// depthLayer]]. The camera pans by moving `world`; the background stays viewport-fixed.
// Plane + object sprites live in their layers for transforms but RENDER through
// depthLayer, sorted by DepthKey — preserving legacy cross-object interleaving.
export class SceneRoot {
    public readonly container: Container;
    public readonly world: Container;
    public readonly planeLayer: Container;
    public readonly objectLayer: Container;
    public readonly cursorLayer: Container;
    public readonly depthLayer: RenderLayer;
    // updated in place by setViewport; the Picker installs it as the root hitArea
    public readonly viewport = new Rectangle();

    private _background: Sprite;

    constructor() {
        this.container = new Container({ isRenderGroup: true });
        this._background = new Sprite(Texture.WHITE);
        // legacy RoomSpriteCanvas backdrop: black void behind the room
        this._background.tint = 0;
        this.world = new Container();
        this.planeLayer = new Container();
        this.objectLayer = new Container();
        this.cursorLayer = new Container();
        // sorted manually on dirty frames only; zIndex = -DepthKey
        this.depthLayer = new RenderLayer({ sortableChildren: false });

        this.container.addChild(this._background);
        this.container.addChild(this.world);
        this.world.addChild(this.planeLayer);
        this.world.addChild(this.objectLayer);
        this.world.addChild(this.cursorLayer);
        this.world.addChild(this.depthLayer);
    }

    public setViewport(width: number, height: number): void {
        this.viewport.width = width;
        this.viewport.height = height;

        if ((this._background.width !== width) || (this._background.height !== height)) {
            this._background.width = width;
            this._background.height = height;
        }
    }

    public setBackgroundColor(color: number): void {
        this._background.tint = color;
    }

    // background quad inputs for the room change stamp (they fire no counter)
    public get backgroundStamp(): number {
        return (this._background.visible ? 1 : 0) + (this._background.tint * 2);
    }

    public setBackgroundVisible(flag: boolean): void {
        this._background.visible = flag;
    }

    public setCameraOffset(x: number, y: number): void {
        this.world.position.set(x, y);
    }

    public get cameraOffsetX(): number {
        return this.world.position.x;
    }

    public get cameraOffsetY(): number {
        return this.world.position.y;
    }
}
