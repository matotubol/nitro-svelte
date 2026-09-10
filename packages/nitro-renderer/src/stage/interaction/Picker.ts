import type {
    IRoomEventHandler,
    IRoomObject,
    IRoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import {
    NitroLogger,
    RoomObjectCategoryEnum,
    RoomObjectFurnitureActionEvent,
    RoomObjectMouseEvent,
    RoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import type {
    Container,
    FederatedPointerEvent,
    FederatedWheelEvent,
    Sprite,
} from 'pixi.js';
import { RenderTexture, Texture } from 'pixi.js';

import { PlaneKind } from '../../room/object/PlaneKind';
import { IS_DEV } from '../../utils/IsDev';
import type { AlphaHitmapCache } from '../gpu/AlphaHitmapCache';
import type { RoomCamera } from '../room/RoomCamera';
import type { RoomEventBus } from '../room/RoomEventBus';
import { getHitRef } from '../scene/HitRef';
import type { ObjectNode } from '../scene/ObjectNode';
import type { PlaneNode } from '../scene/PlaneNode';
import type { SceneRoot } from '../scene/SceneRoot';
import {
    type AvatarHitmaskRegistry,
    ensureAvatarHitCapture,
    GetAvatarHitmasks,
} from './AvatarHitmask';
import type { CoordResolver, PlaneHit } from './CoordResolver';
import { MouseEventType } from './MouseEventType';
import type { RoomPointerEvent, RoomPointerKind } from './PointerEvents';

const DRAG_THRESHOLD = 15;
const DOUBLE_CLICK_MS = 300;
// how far a click pair may wander and still pair, in canvas pixels (platform default)
const DOUBLE_CLICK_SLOP = 4;

export type PointerModifiers = { alt: boolean; ctrl: boolean; shift: boolean };

export type PickerDeps = {
    roomId: number;
    scene: SceneRoot;
    events: RoomEventBus;
    eventHandler: IRoomEventHandler;
    camera: RoomCamera;
    hitmaps: AlphaHitmapCache;
    // composed avatar pose masks; defaults to the shared registry (tests inject their own)
    avatarMasks?: AvatarHitmaskRegistry;
    // Stage-wired `gpu.isAtlasSlot`: true only for a texture that is a sub-rect of a
    // shared atlas page, i.e. something only an avatar compose can hold. REQUIRED, not
    // optional: it is the only barrier between a slot and the source-keyed
    // `AlphaHitmapCache`, where a slot means a 16 MB whole-page readback cached as one
    // never-invalidated mask for every frame on that page. A guard whose absence
    // silently re-enables the catastrophe it prevents must not be omittable — headless
    // and test wiring pass `() => false` explicitly.
    isComposedAvatarTexture: (texture: Texture) => boolean;
    resolver: CoordResolver;
    getRoomObject: () => IRoomObject | undefined;
    // the depth layer's sorted array (back-to-front); walked in reverse
    layerChildren: () => Container[];
    // last completed visuals-frame content stamp; gates stationary-pointer re-tests
    frameStamp?: () => number;
};

// one resolved sprite hit during the walk (legacy checkMouseHits inner state)
type SpriteHit = {
    object: IRoomObject;
    category: RoomObjectCategoryEnum;
    tag: string;
    localX: number;
    localY: number;
    spriteOffsetX: number;
    spriteOffsetY: number;
    skip: boolean;
    clickHandling: boolean;
    planeHit: PlaneHit | null;
};

// Federated pointer entry point; ports RoomSpriteCanvas.checkMouseHits + useRoomMouse
// drag/click semantics. Front-to-back walk over the depth-sorted sprite list; per-sprite
// AABB reject -> alpha mask consult; planes are hit geometrically. Dragging pans via
// RoomCamera and (once past the threshold) never reaches picking.
export class Picker {
    private _deps: PickerDeps;
    private _avatarMasks: AvatarHitmaskRegistry;
    private _container: Container | null = null;

    // One warn per Picker, never per pointer move: a bypassed capture tap is a wiring
    // fault that holds for the whole session, and hover fires this path continuously.
    // Per-instance rather than per-module so a second room (or a second test case)
    // still gets its own diagnosis instead of inheriting the first one's silence.
    private _uncapturedComposedAvatarWarned = false;

    // per-gesture event id (advanced in dispatch) + per-frame move throttle
    private _eventId = 0;
    private _mouseCheckCount = 0;
    private _mouseSpriteWasHit = false;
    private _mouseOldX = 0;
    private _mouseOldY = 0;

    // legacy _mouseActiveObjects, plus the object ref so a hover-end can still be
    // delivered after the object left the scene or its logic was disposed
    private _mouseActive = new Map<number, { tag: string; object: IRoomObject }>();
    private _eventCache = new Map<
        number,
        { event: IRoomSpriteMouseEvent; object: IRoomObject }
    >();
    private _checked = new Set<number>();
    private _topHit: SpriteHit | null = null;

    // drag state (useRoomMouse port)
    private _lastX = 0;
    private _lastY = 0;
    private _dragStartX = 0;
    private _dragStartY = 0;
    private _isDragged = false;
    private _wasDragged = false;

    // click synthesis (useRoomMouse DOM handler port)
    private _didMove = false;
    /** where the press that opened the current click pair landed */
    private _pairAnchorX = 0;
    private _pairAnchorY = 0;
    private _isMouseDown = false;
    private _lastClick = 0;
    private _clickCount = 0;

    // one gesture's resolved hit walk, shared by its synchronous UP/CLICK/DOUBLE_CLICK
    private _walkScope = false;
    private _walkCache: { x: number; y: number; hits: SpriteHit[] } | null = null;

    // stale-hover retest state: a throttled move or a scene change under a stationary
    // pointer re-runs the hit test next frame so hover enter/leave never goes stale
    private _pointerInside = false;
    private _lastMods: PointerModifiers = { alt: false, ctrl: false, shift: false };
    private _moveThrottled = false;
    private _hoverStamp: number | undefined = undefined;

    // react policy gates: isPlayingGame blocks all dragging, isDecorating blocks drag start
    public isDragBlocked: () => boolean = () => false;
    public isDragStartBlocked: () => boolean = () => false;

    private _onDown = (event: FederatedPointerEvent) => {
        if (event.isPrimary === false) return;

        this.pointerDown(
            event.global.x,
            event.global.y,
            this.modifiers(event),
            event.button,
        );
    };
    private _onMove = (event: FederatedPointerEvent) => {
        if (event.isPrimary === false) return;

        this.pointerMove(
            event.global.x,
            event.global.y,
            this.modifiers(event),
            event.button,
        );
    };
    private _onUp = (event: FederatedPointerEvent) => {
        if (event.isPrimary === false) return;

        this.pointerUp(
            event.global.x,
            event.global.y,
            this.modifiers(event),
            event.button,
        );
    };
    private _onUpOutside = (event: FederatedPointerEvent) => {
        if (event.isPrimary === false) return;

        this.pointerUpOutside();
    };
    private _onLeave = (event: FederatedPointerEvent) => {
        if (event.isPrimary === false) return;

        this.pointerLeave();
    };
    private _onWheel = (event: FederatedWheelEvent) => this.onWheel(event);

    constructor(deps: PickerDeps) {
        this._deps = deps;
        this._avatarMasks = deps.avatarMasks ?? GetAvatarHitmasks();
    }

    public attach(container: Container): void {
        this._container = container;

        // tap avatar host renders so pose masks exist; attach runs after stage host wiring
        ensureAvatarHitCapture(this._avatarMasks);

        // root-only hit target: no pixi tree walk into the sprite pool
        container.eventMode = 'static';
        container.interactiveChildren = false;
        container.hitArea = this._deps.scene.viewport;

        container.on('pointerdown', this._onDown);
        container.on('pointermove', this._onMove);
        container.on('pointerup', this._onUp);
        container.on('pointerupoutside', this._onUpOutside);
        container.on('pointercancel', this._onUpOutside);
        container.on('pointerleave', this._onLeave);
        container.on('wheel', this._onWheel);
    }

    public detach(): void {
        const container = this._container;

        if (!container) return;

        // room teardown is a guaranteed hover-end: pointer claims must not outlive it
        this.pointerLeave();

        // drain pointer state before teardown: EventBoundary trackingData has no destroy
        // hook and would retain destroyed containers from a mid-gesture pointer
        container.eventMode = 'none';
        container.hitArea = null;

        container.off('pointerdown', this._onDown);
        container.off('pointermove', this._onMove);
        container.off('pointerup', this._onUp);
        container.off('pointerupoutside', this._onUpOutside);
        container.off('pointercancel', this._onUpOutside);
        container.off('pointerleave', this._onLeave);
        container.off('wheel', this._onWheel);

        this._container = null;
    }

    // once per frame: move throttle reset (legacy update()), then a stale-hover retest
    // when the throttle ate a trailing move or the scene changed under a stationary
    // pointer — a roll-out must never wait for the next real move
    public onFrame(): void {
        this._mouseCheckCount = 0;

        // every dispatch that reads the top hit re-derives it first; holding it across
        // frames only pins the last-hovered object (and its disposed visualization
        // shell) after removal
        this._topHit = null;

        const stamp = this._deps.frameStamp?.();
        const pending = this._moveThrottled;

        this._moveThrottled = false;

        const stampChanged = stamp !== undefined && !Object.is(stamp, this._hoverStamp);

        this._hoverStamp = stamp;

        if (!this._pointerInside || this._isDragged) return;

        if (pending || stampChanged)
            this.dispatch(
                MouseEventType.MOUSE_MOVE,
                this._lastX,
                this._lastY,
                this._lastMods.alt,
                this._lastMods.ctrl,
                this._lastMods.shift,
                this._isMouseDown,
            );
    }

    private warnUncapturedComposedAvatar(): void {
        if (!IS_DEV || this._uncapturedComposedAvatarWarned) return;

        this._uncapturedComposedAvatarWarned = true;

        NitroLogger.warn(
            'Picker: an atlas-composed avatar texture has no captured pose mask — the ' +
                'AvatarHitmask capture tap was bypassed (host swapped after ' +
                'Picker.attach?). Hit tests degrade to the generic alpha path.',
        );
    }

    private modifiers(event: FederatedPointerEvent): PointerModifiers {
        return {
            alt: event.altKey,
            ctrl: event.ctrlKey || event.metaKey,
            shift: event.shiftKey,
        };
    }

    /* Past the slop the pair is dead until the next press re-anchors it. */
    private notePairTravel(canvasX: number, canvasY: number): void {
        if (this._didMove) return;

        if (
            Math.abs(canvasX - this._pairAnchorX) > DOUBLE_CLICK_SLOP ||
            Math.abs(canvasY - this._pairAnchorY) > DOUBLE_CLICK_SLOP
        ) {
            this._didMove = true;
        }
    }

    public pointerDown(
        canvasX: number,
        canvasY: number,
        mods: PointerModifiers,
        button: number = 0,
    ): void {
        // only the press that OPENS a pair anchors it: re-anchoring on the second would
        // pair two rapid clicks anywhere on the canvas
        if (this._lastClick < Date.now() - DOUBLE_CLICK_MS) {
            this._pairAnchorX = canvasX;
            this._pairAnchorY = canvasY;
            this._didMove = false;
        }

        this.notePairTravel(canvasX, canvasY);

        this._isMouseDown = true;
        this._pointerInside = true;
        this._lastMods = mods;

        this.dispatch(
            MouseEventType.MOUSE_DOWN,
            canvasX,
            canvasY,
            mods.alt,
            mods.ctrl,
            mods.shift,
            this._isMouseDown,
            button,
        );
    }

    public pointerMove(
        canvasX: number,
        canvasY: number,
        mods: PointerModifiers,
        button: number = 0,
    ): void {
        this.notePairTravel(canvasX, canvasY);

        this._pointerInside = true;
        this._lastMods = mods;

        this.dispatch(
            MouseEventType.MOUSE_MOVE,
            canvasX,
            canvasY,
            mods.alt,
            mods.ctrl,
            mods.shift,
            this._isMouseDown,
            button,
        );
    }

    public pointerUp(
        canvasX: number,
        canvasY: number,
        mods: PointerModifiers,
        button: number = 0,
    ): void {
        this._isMouseDown = false;

        // UP, CLICK and DOUBLE_CLICK land at one coordinate in one synchronous burst;
        // no scene work can run between them, so one hit walk serves them all
        this._walkScope = true;

        try {
            this.dispatch(
                MouseEventType.MOUSE_UP,
                canvasX,
                canvasY,
                mods.alt,
                mods.ctrl,
                mods.shift,
                this._isMouseDown,
                button,
            );

            if (button !== 0) return;

            // legacy 300ms pair timer, guarded by "no move since the last press"
            let isDoubleClick = false;

            if (this._lastClick) {
                this._clickCount = 1;

                if (this._lastClick >= Date.now() - DOUBLE_CLICK_MS) this._clickCount++;
            }

            this._lastClick = Date.now();

            if (this._clickCount === 2) {
                if (!this._didMove) isDoubleClick = true;

                this._clickCount = 0;
                this._lastClick = 0;
            }

            this.dispatch(
                MouseEventType.MOUSE_CLICK,
                canvasX,
                canvasY,
                mods.alt,
                mods.ctrl,
                mods.shift,
                this._isMouseDown,
                button,
            );

            // the pair's second click is still a click — a rapid tile click must still
            // walk. DOUBLE_CLICK follows for the consumers that want the pair; none of
            // them relied on that click being swallowed (RoomLogic drops it, furni use
            // repeats the first click's own select/walk before using).
            if (isDoubleClick)
                this.dispatch(
                    MouseEventType.DOUBLE_CLICK,
                    canvasX,
                    canvasY,
                    mods.alt,
                    mods.ctrl,
                    mods.shift,
                    this._isMouseDown,
                    button,
                );
        } finally {
            this._walkScope = false;
            this._walkCache = null;
        }
    }

    public pointerUpOutside(): void {
        this._isMouseDown = false;
        this._isDragged = false;
        this._wasDragged = false;
    }

    // pointer left the canvas (or the room is going away): everything hovered rolls out
    public pointerLeave(): void {
        this._pointerInside = false;
        this.flushHover();
    }

    private onWheel(event: FederatedWheelEvent): void {
        this._deps.events.emit('wheel', {
            deltaY: event.deltaY,
            screen: { x: event.global.x, y: event.global.y },
            modifiers: {
                alt: event.altKey,
                ctrl: event.ctrlKey || event.metaKey,
                shift: event.shiftKey,
            },
        });
    }

    // full pipeline for one pointer event; public so unit tests can drive it directly
    public dispatch(
        type: string,
        canvasX: number,
        canvasY: number,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        buttonDown: boolean,
        button: number = 0,
    ): void {
        // a fresh id per dispatched gesture: everything one gesture reaches shares it
        // (that is what lets a furni claim the tile click under it), but two gestures
        // never do — a second click inside one slow frame must still act
        this._eventId++;

        const dragConsumed = this.handleDragging(
            canvasX,
            canvasY,
            type,
            altKey,
            ctrlKey,
            shiftKey,
        );

        if (!dragConsumed) {
            if (
                !this.handleMouseEvent(
                    canvasX,
                    canvasY,
                    type,
                    altKey,
                    ctrlKey,
                    shiftKey,
                    buttonDown,
                )
            ) {
                this.synthesizeRoomEvent(type, altKey, ctrlKey, shiftKey, buttonDown);
            }

            this.emitPointer(type, canvasX, canvasY, altKey, ctrlKey, shiftKey, button);
        }

        this._lastX = canvasX;
        this._lastY = canvasY;
    }

    // useRoomMouse.handleRoomDragging port; returns true when the event is consumed
    private handleDragging(
        x: number,
        y: number,
        type: string,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
    ): boolean {
        if (this.isDragBlocked()) return false;

        let offsetX = x - this._lastX;
        let offsetY = y - this._lastY;

        if (type === MouseEventType.MOUSE_DOWN) {
            if (!altKey && !ctrlKey && !shiftKey && !this.isDragStartBlocked()) {
                this._isDragged = true;
                this._wasDragged = false;
                this._dragStartX = this._lastX;
                this._dragStartY = this._lastY;
            }
        } else if (type === MouseEventType.MOUSE_UP) {
            if (this._isDragged) this._isDragged = false;
        } else if (type === MouseEventType.MOUSE_MOVE) {
            if (this._isDragged) {
                if (!this._wasDragged) {
                    offsetX = x - this._dragStartX;
                    offsetY = y - this._dragStartY;

                    if (
                        offsetX <= -DRAG_THRESHOLD ||
                        offsetX >= DRAG_THRESHOLD ||
                        offsetY <= -DRAG_THRESHOLD ||
                        offsetY >= DRAG_THRESHOLD
                    ) {
                        this._wasDragged = true;
                    }

                    offsetX = 0;
                    offsetY = 0;
                }

                if (offsetX !== 0 || offsetY !== 0) {
                    this._wasDragged = true;

                    this._deps.camera.panBy(offsetX, offsetY);
                }

                // past the threshold, moves pan the camera and never reach picking
                if (this._wasDragged) return true;
            }
        } else if (
            type === MouseEventType.MOUSE_CLICK ||
            type === MouseEventType.DOUBLE_CLICK
        ) {
            this._isDragged = false;

            if (this._wasDragged) {
                this._wasDragged = false;

                return true;
            }
        }

        return false;
    }

    // RoomSpriteCanvas.handleMouseEvent port; canvas -> projection space via camera pan
    private handleMouseEvent(
        canvasX: number,
        canvasY: number,
        type: string,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        buttonDown: boolean,
    ): boolean {
        const projX = canvasX - this._deps.scene.cameraOffsetX;
        const projY = canvasY - this._deps.scene.cameraOffsetY;

        if (this._mouseCheckCount > 0 && type === MouseEventType.MOUSE_MOVE) {
            // a dropped trailing move re-tests next frame at the last position
            this._moveThrottled = true;

            return this._mouseSpriteWasHit;
        }

        this._mouseSpriteWasHit = this.checkMouseHits(
            Math.trunc(projX),
            Math.trunc(projY),
            type,
            altKey,
            ctrlKey,
            shiftKey,
            buttonDown,
        );
        this._mouseCheckCount++;

        return this._mouseSpriteWasHit;
    }

    // RoomSpriteCanvas.checkMouseHits port over the depth-sorted list (reverse = topmost first)
    private checkMouseHits(
        x: number,
        y: number,
        type: string,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        buttonDown: boolean,
    ): boolean {
        let didHitSprite = false;

        this._checked.clear();
        this._topHit = null;

        const hits = this.resolveHits(x, y);

        for (const hit of hits) {
            // clickHandling sprites swallow clicks without hitting (legacy quirk kept)
            if (
                hit.clickHandling &&
                (type === MouseEventType.MOUSE_CLICK ||
                    type === MouseEventType.DOUBLE_CLICK)
            )
                continue;

            const identifier = hit.object.instanceId;

            if (!this._checked.has(identifier)) {
                const previousTag = this._mouseActive.get(identifier)?.tag;

                if (previousTag !== undefined && previousTag !== hit.tag) {
                    this._eventCache.set(identifier, {
                        event: this.createMouseEvent(
                            0,
                            0,
                            0,
                            0,
                            MouseEventType.ROLL_OUT,
                            previousTag,
                            altKey,
                            ctrlKey,
                            shiftKey,
                            buttonDown,
                        ),
                        object: hit.object,
                    });
                }

                let mouseEvent: IRoomSpriteMouseEvent;

                if (
                    type === MouseEventType.MOUSE_MOVE &&
                    (previousTag === undefined || previousTag !== hit.tag)
                ) {
                    mouseEvent = this.createMouseEvent(
                        x,
                        y,
                        hit.localX,
                        hit.localY,
                        MouseEventType.ROLL_OVER,
                        hit.tag,
                        altKey,
                        ctrlKey,
                        shiftKey,
                        buttonDown,
                    );
                } else {
                    mouseEvent = this.createMouseEvent(
                        x,
                        y,
                        hit.localX,
                        hit.localY,
                        type,
                        hit.tag,
                        altKey,
                        ctrlKey,
                        shiftKey,
                        buttonDown,
                    );

                    mouseEvent.spriteOffsetX = hit.spriteOffsetX;
                    mouseEvent.spriteOffsetY = hit.spriteOffsetY;
                }

                this._mouseActive.set(identifier, { tag: hit.tag, object: hit.object });

                // unmoved mouse-moves are not re-buffered (legacy same-coordinate filter);
                // roll-over transitions bypass it (the world moves under a still pointer)
                if (
                    type !== MouseEventType.MOUSE_MOVE ||
                    x !== this._mouseOldX ||
                    y !== this._mouseOldY ||
                    mouseEvent.type === MouseEventType.ROLL_OVER
                ) {
                    this._eventCache.set(identifier, {
                        event: mouseEvent,
                        object: hit.object,
                    });
                }

                this._checked.add(identifier);
            }

            didHitSprite = true;

            if (!this._topHit) this._topHit = hit;
        }

        // objects no longer under the pointer get a ROLL_OUT
        for (const [identifier, active] of [...this._mouseActive.entries()]) {
            if (this._checked.has(identifier)) continue;

            this._mouseActive.delete(identifier);
            this.releaseHover(
                identifier,
                active,
                altKey,
                ctrlKey,
                shiftKey,
                buttonDown,
            );
        }

        this.processMouseEvents();

        this._mouseOldX = x;
        this._mouseOldY = y;

        return didHitSprite;
    }

    // the depth walk itself — every non-skip sprite under (x, y), topmost first; the
    // expensive half of a hit test, which is why a pointer-up burst reuses one walk
    private resolveHits(x: number, y: number): SpriteHit[] {
        const cache = this._walkScope ? this._walkCache : null;

        if (cache && cache.x === x && cache.y === y) return cache.hits;

        const hits: SpriteHit[] = [];
        const children = this._deps.layerChildren();

        for (let i = children.length - 1; i >= 0; i--) {
            const sprite = children[i] as Sprite;

            if (!sprite.visible) continue;

            const ref = getHitRef(sprite);

            if (!ref) continue;

            const hit =
                ref.kind === 'plane'
                    ? this.hitPlane(ref.plane, ref.index, x, y)
                    : this.hitObjectSprite(ref.node, ref.slot, sprite, x, y);

            if (!hit || hit.skip) continue;

            hits.push(hit);
        }

        if (this._walkScope) this._walkCache = { x, y, hits };

        return hits;
    }

    // buffered ROLL_OUT plus, when the logic is already disposed and can no longer
    // relay it, a direct cursor release — pointer claims must not outlive removal
    private releaseHover(
        identifier: number,
        active: { tag: string; object: IRoomObject },
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        buttonDown: boolean,
    ): void {
        this._eventCache.set(identifier, {
            event: this.createMouseEvent(
                0,
                0,
                0,
                0,
                MouseEventType.ROLL_OUT,
                active.tag,
                altKey,
                ctrlKey,
                shiftKey,
                buttonDown,
            ),
            object: active.object,
        });

        if (!active.object.mouseHandler)
            this._deps.eventHandler.handleRoomObjectEvent(
                new RoomObjectFurnitureActionEvent(
                    RoomObjectFurnitureActionEvent.MOUSE_ARROW,
                    active.object,
                ),
            );
    }

    // unconditional hover-end for everything active (canvas leave, room teardown)
    private flushHover(): void {
        if (!this._mouseActive.size) return;

        for (const [identifier, active] of [...this._mouseActive.entries()]) {
            this._mouseActive.delete(identifier);
            this.releaseHover(
                identifier,
                active,
                false,
                false,
                false,
                this._isMouseDown,
            );
        }

        this.processMouseEvents();
    }

    private hitObjectSprite(
        node: ObjectNode,
        slot: number,
        sprite: Sprite,
        x: number,
        y: number,
    ): SpriteHit | null {
        const record = node.hitRecord(slot);
        const owner = node.owner;

        if (!record || !owner) return null;

        const tolerance = record.alphaTolerance;

        // MATCH_NOTHING: never pickable (legacy containsXY)
        if (tolerance > 255) return null;

        const texture = sprite.texture;

        if (!texture || texture === Texture.EMPTY || !texture.source) return null;

        const rawX = x - (node.screenX + record.offsetX);
        const rawY = y - (node.screenY + record.offsetY);

        // flip-aware local texel coords; a mirrored pixel column is width-1-c, hence the
        // extra -1 (the legacy scale-multiply was off by one on both flipped edges)
        let localX = rawX / sprite.scale.x;
        let localY = rawY / sprite.scale.y;

        if (sprite.scale.x < 0) localX -= 1;
        if (sprite.scale.y < 0) localY -= 1;

        if (
            localX < 0 ||
            localY < 0 ||
            localX >= texture.width ||
            localY >= texture.height
        )
            return null;

        if (tolerance > 0) {
            // Avatar poses answer from the CPU-composed mask (or its tighter-than-AABB
            // part-rect fallback while composing) — never from the raw AABB. Asked for
            // EVERY owner category, not just Unit: `AvatarHitmaskRegistry.test` returns
            // `undefined` for any texture it never captured, so the registry is its own
            // filter and a category gate buys nothing. It costs, though — a mannequin
            // (FurnitureMannequinVisualization.getTexture returns a composed 90x130
            // avatar frame into a FURNITURE sprite record) is a non-Unit owner holding a
            // real captured mask, and a Unit-only gate would throw that mask away and
            // send the mannequin into the source-keyed path below with a page source.
            const composed = this._avatarMasks.test(texture, localX, localY, tolerance);

            if (composed !== undefined) {
                if (!composed) return null;
            } else if (this._deps.isComposedAvatarTexture(texture)) {
                // Tripwire, and a hard stop. An atlas slot can only have come out of an
                // avatar compose, so `undefined` above means the capture tap that should
                // have run on that compose did not — the latent failure of the hitmask
                // design, silent until now because the symptom (an AABB hit instead of a
                // pixel hit) looks like nothing at all. The AABB result stands and the
                // generic path below is deliberately NOT taken: it keys by
                // `texture.source`, which for a slot is the whole 2048² page, so it would
                // read back 16 MB and then cache one avatar's mask for all ~315 frames on
                // that page. Loud once, degraded, and cheap.
                this.warnUncapturedComposedAvatar();
            } else {
                // Render-target sources re-blit in place; the record counter versions
                // the mask. Only non-slot textures reach here: the branch above
                // intercepts every atlas slot, and `AlphaHitmapCache.test` refuses a
                // slot above its STATES lookup regardless — no mask is ever built for
                // one, so there is nothing here for a slot to version.
                const version =
                    texture instanceof RenderTexture ? record.updateCounter : 0;
                const result = this._deps.hitmaps.test(
                    texture,
                    localX,
                    localY,
                    tolerance,
                    version,
                );

                // null = mask pending: the AABB result stands
                if (result === false) return null;
            }
        }

        return {
            object: owner.object,
            category: owner.category,
            tag: record.tag,
            localX: rawX,
            localY: rawY,
            spriteOffsetX: record.offsetX,
            spriteOffsetY: record.offsetY,
            skip: record.skipMouseHandling,
            clickHandling: record.clickHandling,
            planeHit: null,
        };
    }

    private hitPlane(
        plane: PlaneNode,
        index: number,
        x: number,
        y: number,
    ): SpriteHit | null {
        if (plane.disposed || !plane.projectionVisible || !plane.canBeVisible)
            return null;

        // legacy RoomVisualization marked sub-tile walls MATCH_NOTHING
        if (
            plane.type === PlaneKind.WALL &&
            (plane.leftSideLength < 1 || plane.rightSideLength < 1)
        )
            return null;

        const hit = this._deps.resolver.resolvePlane(plane, x, y);

        if (!hit?.inBounds) return null;

        const roomObject = this._deps.getRoomObject();

        if (!roomObject) return null;

        // tag format from legacy RoomVisualization.defineSprites; RoomLogic parses '@N'
        const tag =
            plane.type === PlaneKind.WALL
                ? `plane.wall@${index + 1}`
                : plane.type === PlaneKind.FLOOR
                  ? `plane.floor@${index + 1}`
                  : `plane@${index + 1}`;

        return {
            object: roomObject,
            category: RoomObjectCategoryEnum.Room,
            tag,
            localX: x - plane.screenX,
            localY: y - plane.screenY,
            spriteOffsetX: 0,
            spriteOffsetY: 0,
            skip: false,
            clickHandling: false,
            planeHit: hit,
        };
    }

    // legacy createMouseEvent: screenX/Y already projection-space here (no width/2 shim)
    private createMouseEvent(
        x: number,
        y: number,
        localX: number,
        localY: number,
        type: string,
        tag: string,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        buttonDown: boolean,
    ): IRoomSpriteMouseEvent {
        return new RoomSpriteMouseEvent(
            type,
            this._eventId,
            tag,
            x,
            y,
            localX,
            localY,
            ctrlKey,
            altKey,
            shiftKey,
            buttonDown,
        );
    }

    private processMouseEvents(): void {
        for (const { event, object } of this._eventCache.values()) {
            this._deps.eventHandler.handleRoomCanvasMouseEvent(event, object);
        }

        this._eventCache.clear();
    }

    // no-hit: synthesize the room-object event exactly like the legacy useRoomMouse
    private synthesizeRoomEvent(
        type: string,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        buttonDown: boolean,
    ): void {
        const roomObject = this._deps.getRoomObject();

        if (!roomObject) return;

        let eventType = '';

        if (type === MouseEventType.MOUSE_CLICK) eventType = RoomObjectMouseEvent.CLICK;
        else if (type === MouseEventType.MOUSE_MOVE)
            eventType = RoomObjectMouseEvent.MOUSE_MOVE;
        else if (type === MouseEventType.MOUSE_DOWN)
            eventType = RoomObjectMouseEvent.MOUSE_DOWN;
        else if (type === MouseEventType.MOUSE_UP)
            eventType = RoomObjectMouseEvent.MOUSE_UP;

        this._deps.eventHandler.handleRoomObjectEvent(
            new RoomObjectMouseEvent(
                eventType,
                roomObject,
                -1,
                altKey,
                ctrlKey,
                shiftKey,
                buttonDown,
            ),
        );
    }

    private emitPointer(
        type: string,
        canvasX: number,
        canvasY: number,
        altKey: boolean,
        ctrlKey: boolean,
        shiftKey: boolean,
        button: number,
    ): void {
        let kind: RoomPointerKind;

        if (type === MouseEventType.MOUSE_MOVE) kind = 'move';
        else if (type === MouseEventType.MOUSE_DOWN) kind = 'down';
        else if (type === MouseEventType.MOUSE_UP) kind = 'up';
        else if (type === MouseEventType.MOUSE_CLICK) kind = 'click';
        else if (type === MouseEventType.DOUBLE_CLICK) kind = 'double-click';
        else return;

        const top = this._topHit;
        const planeHit = top?.planeHit ?? null;
        const isFloor = !!planeHit && planeHit.plane.type === PlaneKind.FLOOR;

        const payload: RoomPointerEvent = {
            kind,
            roomId: this._deps.roomId,
            object: top
                ? {
                      id: top.object.id,
                      category: top.category,
                      type: top.object.type,
                      tag: top.tag,
                  }
                : null,
            tile:
                planeHit && isFloor
                    ? { x: planeHit.tileX, y: planeHit.tileY, z: planeHit.tileZ }
                    : null,
            wall:
                planeHit && !isFloor
                    ? {
                          location: {
                              x: planeHit.plane.location.x,
                              y: planeHit.plane.location.y,
                              z: planeHit.plane.location.z,
                          },
                          x: planeHit.planeX,
                          y: planeHit.planeY,
                          direction: this._deps.resolver.wallDirection(planeHit.plane),
                      }
                    : null,
            screen: { x: canvasX, y: canvasY },
            modifiers: { alt: altKey, ctrl: ctrlKey, shift: shiftKey },
            button,
            eventId: this._eventId,
        };

        this._deps.events.emit('pointer', payload);
    }
}
