import { RoomObjectSpriteTypeEnum } from '@nitrodevco/nitro-api';
import { AlphaTolerance, type IRoomObjectSprite } from '@nitrodevco/nitro-api';
import type { BLEND_MODES, Filter } from 'pixi.js';
import { Texture } from 'pixi.js';

// property classes a record mutation can dirty; the scene applies only flipped classes
export const SpriteDirtyFlags = {
    TEXTURE: 1,
    TRANSFORM: 2,
    PAINT: 4,
    VISIBILITY: 8,
    HIT: 16,
    DEPTH: 32,
    META: 64,
    FILTERS: 128,
    ALL: 255,
} as const;

// scene-side view of a record that hands over its accumulated dirty classes
export type ChangeTrackedSprite = IRoomObjectSprite & { consumeDirty(): number };

export class RoomObjectSprite implements IRoomObjectSprite {
    private static SPRITE_COUNTER: number = 0;

    private _id: number = RoomObjectSprite.SPRITE_COUNTER++;
    private _name: string = '';
    private _type: string = '';
    private _spriteType: RoomObjectSpriteTypeEnum = RoomObjectSpriteTypeEnum.Default;
    private _texture: Texture = Texture.EMPTY;

    private _width: number = 0;
    private _height: number = 0;
    private _offsetX: number = 0;
    private _offsetY: number = 0;
    private _flipH: boolean = false;
    private _flipV: boolean = false;
    private _direction: number = 0;

    private _alpha: number = 255;
    private _blendMode: BLEND_MODES = 'normal';
    private _color: number = 0xffffff;
    private _relativeDepth: number = 0;
    private _varyingDepth: boolean = false;
    private _libraryAssetName: string = '';
    private _clickHandling: boolean = false;
    private _skipMouseHandling: boolean = false;
    private _visible: boolean = true;
    private _tag: string = '';
    private _posture: string = '';
    private _alphaTolerance: number = AlphaTolerance.MATCH_OPAQUE_PIXELS;
    private _filters: Filter[] = [];

    // fresh records apply fully on their first sync
    private _dirty: number = SpriteDirtyFlags.ALL;
    private _version: number = 0;
    private _onChange: (() => void) | undefined;

    // onChange lets the owning visualization derive its sprite counter from record bumps
    constructor(onChange?: () => void) {
        this._onChange = onChange;
    }

    // every mutation funnels here: class bit + record version + owner notification
    private mark(flag: number): void {
        this._dirty |= flag;
        this._version++;
        this._onChange?.();
    }

    // scene consume: hand over the accumulated class bits, reset for the next frame
    public consumeDirty(): number {
        const dirty = this._dirty;

        this._dirty = 0;

        return dirty;
    }

    public dispose(): void {
        this._texture = Texture.EMPTY;
        this._width = 0;
        this._height = 0;
    }

    public increaseUpdateCounter(): void {
        this.mark(SpriteDirtyFlags.ALL);
    }

    public get id(): number {
        return this._id;
    }

    public set id(id: number) {
        this._id = id;
    }

    public get name(): string {
        return this._name;
    }

    public set name(name: string) {
        if (this._name === name) return;

        this._name = name;

        this.mark(SpriteDirtyFlags.META);
    }

    public get type(): string {
        return this._type;
    }

    public set type(type: string) {
        this._type = type;
    }

    public get spriteType(): number {
        return this._spriteType;
    }

    public set spriteType(type: number) {
        this._spriteType = type;
    }

    public get texture(): Texture {
        return this._texture;
    }

    public set texture(texture: Texture) {
        if (this._texture === texture) return;

        if (texture) {
            this._width = texture.width;
            this._height = texture.height;
        }

        this._texture = texture;

        this.mark(SpriteDirtyFlags.TEXTURE);
    }

    public get width(): number {
        return this._width;
    }

    public get height(): number {
        return this._height;
    }

    public get offsetX(): number {
        return this._offsetX;
    }

    public set offsetX(x: number) {
        if (this._offsetX === x) return;

        this._offsetX = x;

        this.mark(SpriteDirtyFlags.TRANSFORM);
    }

    public get offsetY(): number {
        return this._offsetY;
    }

    public set offsetY(y: number) {
        if (this._offsetY === y) return;

        this._offsetY = y;

        this.mark(SpriteDirtyFlags.TRANSFORM);
    }

    public get flipH(): boolean {
        return this._flipH;
    }

    public set flipH(flip: boolean) {
        if (this._flipH === flip) return;

        this._flipH = flip;

        this.mark(SpriteDirtyFlags.TRANSFORM);
    }

    public get flipV(): boolean {
        return this._flipV;
    }

    public set flipV(flip: boolean) {
        if (this._flipV === flip) return;

        this._flipV = flip;

        this.mark(SpriteDirtyFlags.TRANSFORM);
    }

    public get direction(): number {
        return this._direction;
    }

    public set direction(direction: number) {
        this._direction = direction;
    }

    public get alpha(): number {
        return this._alpha;
    }

    public set alpha(alpha: number) {
        alpha = alpha & 0xff;

        if (this._alpha === alpha) return;

        this._alpha = alpha;

        this.mark(SpriteDirtyFlags.PAINT);
    }

    public get blendMode(): BLEND_MODES {
        return this._blendMode;
    }

    public set blendMode(blend: BLEND_MODES) {
        if (this._blendMode === blend) return;

        this._blendMode = blend;

        this.mark(SpriteDirtyFlags.PAINT);
    }

    public get color(): number {
        return this._color;
    }

    public set color(color: number) {
        color = color & 0xffffff;

        if (this._color === color) return;

        this._color = color;

        this.mark(SpriteDirtyFlags.PAINT);
    }

    public get relativeDepth(): number {
        return this._relativeDepth;
    }

    public set relativeDepth(depth: number) {
        if (this._relativeDepth === depth) return;

        this._relativeDepth = depth;

        this.mark(SpriteDirtyFlags.DEPTH);
    }

    public get varyingDepth(): boolean {
        return this._varyingDepth;
    }

    public set varyingDepth(flag: boolean) {
        if (flag === this._varyingDepth) return;

        this._varyingDepth = flag;

        this.mark(SpriteDirtyFlags.DEPTH);
    }

    public get libraryAssetName(): string {
        return this._libraryAssetName;
    }

    public set libraryAssetName(value: string) {
        this._libraryAssetName = value;
    }

    public get clickHandling(): boolean {
        return this._clickHandling;
    }

    public set clickHandling(flag: boolean) {
        this._clickHandling = flag;
    }

    public get visible(): boolean {
        return this._visible;
    }

    public set visible(visible: boolean) {
        if (this._visible === visible) return;

        this._visible = visible;

        this.mark(SpriteDirtyFlags.VISIBILITY);
    }

    public get tag(): string {
        return this._tag;
    }

    public set tag(tag: string) {
        if (this._tag === tag) return;

        this._tag = tag;

        this.mark(SpriteDirtyFlags.HIT);
    }

    public get posture(): string {
        return this._posture;
    }

    public set posture(posture: string) {
        if (this._posture === posture) return;

        this._posture = posture;

        this.mark(SpriteDirtyFlags.META);
    }

    public get alphaTolerance(): number {
        return this._alphaTolerance;
    }

    public set alphaTolerance(tolerance: number) {
        if (this._alphaTolerance === tolerance) return;

        this._alphaTolerance = tolerance;

        this.mark(SpriteDirtyFlags.HIT);
    }

    public get filters(): Filter[] {
        return this._filters;
    }

    // same-instance reassign is a no-op: callers hand over a fresh array to change filters
    public set filters(filters: Filter[]) {
        if (this._filters === filters) return;

        this._filters = filters;

        this.mark(SpriteDirtyFlags.FILTERS);
    }

    public get updateCounter(): number {
        return this._version;
    }

    public get skipMouseHandling(): boolean {
        return this._skipMouseHandling;
    }

    public set skipMouseHandling(flag: boolean) {
        this._skipMouseHandling = flag;
    }
}
