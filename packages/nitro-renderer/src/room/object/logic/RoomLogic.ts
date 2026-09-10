import type {
    IRoomGeometry,
    IRoomMapData,
    IRoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import {
    ColorConverter,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
    RoomObjectVariableEnum,
    RoomObjectWallMouseEvent,
    Vector3d,
} from '@nitrodevco/nitro-api';
import { Point } from 'pixi.js';

import { MouseEventType } from '../../../stage/interaction/MouseEventType';
import {
    ObjectRoomColorUpdateMessage,
    ObjectRoomFloorHoleUpdateMessage,
    ObjectRoomMapUpdateMessage,
    ObjectRoomMaskUpdateMessage,
    ObjectRoomPlanePropertyUpdateMessage,
    ObjectRoomPlaneVisibilityUpdateMessage,
    ObjectRoomUpdateMessage,
} from '../../messages';
import { PlaneKind } from '../PlaneKind';
import { RoomMapData } from '../RoomMapData';
import { RoomPlaneBitmapMaskData } from '../RoomPlaneBitmapMaskData';
import { RoomPlaneBitmapMaskParser } from '../RoomPlaneBitmapMaskParser';
import { RoomPlaneParser } from '../RoomPlaneParser';
import { RoomObjectLogicBase } from './RoomObjectLogicBase';
import { registerMessageStage, UpdateHandlerMap } from './UpdateMessageDispatch';

const COLOR_TRANSITION_LENGTH = 1500;

export class RoomLogic extends RoomObjectLogicBase {
    private _planeParser: RoomPlaneParser = new RoomPlaneParser();
    private _planeBitmapMaskParser: RoomPlaneBitmapMaskParser =
        new RoomPlaneBitmapMaskParser();
    private _color = 0xffffff;
    private _light = 0xff;
    private _originalColor = 0xffffff;
    private _originalLight = 0xff;
    private _targetColor = 0xffffff;
    private _targetLight = 0xff;
    private _colorChangedTime = 0;
    private _needsMapUpdate = false;

    public override getEventTypes(): string[] {
        return this.mergeTypes(super.getEventTypes(), [
            RoomObjectMouseEvent.MOUSE_MOVE,
            RoomObjectMouseEvent.CLICK,
        ]);
    }

    public override dispose(): void {
        super.dispose();

        if (this._planeParser) {
            this._planeParser.dispose();

            this._planeParser = null!;
        }

        if (this._planeBitmapMaskParser) {
            this._planeBitmapMaskParser.dispose();

            this._planeBitmapMaskParser = null!;
        }
    }

    public override initialize(roomMap: IRoomMapData): void {
        if (
            !(roomMap instanceof RoomMapData) ||
            !this._planeParser.initializeFromMapData(roomMap)
        )
            return;

        this.object.model.setValue(RoomObjectVariableEnum.RoomMapData, roomMap);
        this.object.model.setValue(
            RoomObjectVariableEnum.RoomBackgroundColor,
            0xffffff,
        );
        this.object.model.setValue(RoomObjectVariableEnum.RoomFloorVisibility, 1);
        this.object.model.setValue(RoomObjectVariableEnum.RoomWallVisibility, 1);
        this.object.model.setValue(RoomObjectVariableEnum.RoomLandscapeVisibility, 1);
    }

    public override update(time: number): void {
        super.update(time);

        this.updateBackgroundColor(time);

        if (this._needsMapUpdate) {
            const mapData = this._planeParser.getMapData();

            this.object.model.setValue(RoomObjectVariableEnum.RoomMapData, mapData);
            this.object.model.setValue(
                RoomObjectVariableEnum.RoomFloorHoleUpdateTime,
                time,
            );

            this._planeParser.initializeFromMapData(mapData);

            this._needsMapUpdate = false;
        }
    }

    private applyRoomUpdate(message: ObjectRoomUpdateMessage): void {
        switch (message.type) {
            case ObjectRoomUpdateMessage.ROOM_FLOOR_UPDATE:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomFloorType,
                    message.value,
                );
                return;
            case ObjectRoomUpdateMessage.ROOM_WALL_UPDATE:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomWallType,
                    message.value,
                );
                return;
            case ObjectRoomUpdateMessage.ROOM_LANDSCAPE_UPDATE:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomLandscapeType,
                    message.value,
                );
                return;
        }
    }

    private applyMaskUpdate(message: ObjectRoomMaskUpdateMessage): void {
        let update = false;

        switch (message.type) {
            case ObjectRoomMaskUpdateMessage.ADD_MASK: {
                let maskCategory = RoomPlaneBitmapMaskData.WINDOW;

                if (message.maskCategory === ObjectRoomMaskUpdateMessage.HOLE)
                    maskCategory = RoomPlaneBitmapMaskData.HOLE;

                if (message.maskId && message.maskType && message.maskLocation)
                    this._planeBitmapMaskParser.addMask(
                        message.maskId,
                        message.maskType,
                        message.maskLocation,
                        maskCategory,
                    );

                update = true;
                break;
            }
            case ObjectRoomMaskUpdateMessage.REMOVE_MASK:
                update = this._planeBitmapMaskParser.removeMask(message.maskId);
                break;
        }

        if (update)
            this.object.model.setValue(
                RoomObjectVariableEnum.RoomPlaneMaskData,
                this._planeBitmapMaskParser.getMaskData(),
            );
    }

    private applyPlaneVisibility(
        message: ObjectRoomPlaneVisibilityUpdateMessage,
    ): void {
        switch (message.type) {
            case ObjectRoomPlaneVisibilityUpdateMessage.FLOOR_VISIBILITY:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomFloorVisibility,
                    message.visible ? 1 : 0,
                );
                return;
            case ObjectRoomPlaneVisibilityUpdateMessage.WALL_VISIBILITY:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomWallVisibility,
                    message.visible ? 1 : 0,
                );
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomLandscapeVisibility,
                    message.visible ? 1 : 0,
                );
                return;
        }
    }

    private applyPlaneProperty(message: ObjectRoomPlanePropertyUpdateMessage): void {
        switch (message.type) {
            case ObjectRoomPlanePropertyUpdateMessage.FLOOR_THICKNESS:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomFloorThickness,
                    message.value,
                );
                return;
            case ObjectRoomPlanePropertyUpdateMessage.WALL_THICKNESS:
                this.object.model.setValue(
                    RoomObjectVariableEnum.RoomWallThickness,
                    message.value,
                );
                return;
        }
    }

    private applyFloorHole(message: ObjectRoomFloorHoleUpdateMessage): void {
        switch (message.type) {
            case ObjectRoomFloorHoleUpdateMessage.ADD:
                this._planeParser.addFloorHole(
                    message.id,
                    message.x,
                    message.y,
                    message.width,
                    message.height,
                );
                this._needsMapUpdate = true;
                return;
            case ObjectRoomFloorHoleUpdateMessage.REMOVE:
                this._planeParser.removeFloorHole(message.id);
                this._needsMapUpdate = true;
                return;
        }
    }

    private applyColorUpdate(message: ObjectRoomColorUpdateMessage): void {
        this._originalColor = this._color;
        this._originalLight = this._light;
        this._targetColor = message.color;
        this._targetLight = message.light;
        this._colorChangedTime = this.time;

        this.object.model.setValue(
            RoomObjectVariableEnum.RoomColorizeBgOnly,
            message.backgroundOnly,
        );
    }

    private applyMapUpdate(message: ObjectRoomMapUpdateMessage): void {
        this.object.model.setValue(RoomObjectVariableEnum.RoomMapData, message.mapData);
        this.object.model.setValue(
            RoomObjectVariableEnum.RoomFloorHoleUpdateTime,
            this.time,
        );

        this._planeParser.initializeFromMapData(message.mapData);
    }

    static {
        const handlers = new UpdateHandlerMap<RoomLogic>()
            .on(ObjectRoomUpdateMessage, (logic, message) =>
                logic.applyRoomUpdate(message),
            )
            .on(ObjectRoomMaskUpdateMessage, (logic, message) =>
                logic.applyMaskUpdate(message),
            )
            .on(ObjectRoomPlaneVisibilityUpdateMessage, (logic, message) =>
                logic.applyPlaneVisibility(message),
            )
            .on(ObjectRoomPlanePropertyUpdateMessage, (logic, message) =>
                logic.applyPlaneProperty(message),
            )
            .on(ObjectRoomFloorHoleUpdateMessage, (logic, message) =>
                logic.applyFloorHole(message),
            )
            .on(ObjectRoomColorUpdateMessage, (logic, message) =>
                logic.applyColorUpdate(message),
            )
            .on(ObjectRoomMapUpdateMessage, (logic, message) =>
                logic.applyMapUpdate(message),
            );

        // legacy quirk kept: RoomLogic never descends — the generic location/direction
        // stage does not apply to the room object
        registerMessageStage(RoomLogic, (logic, message) => {
            if (!message) return;

            handlers.dispatch(logic, message);
        });
    }

    public override mouseEvent(
        event: IRoomSpriteMouseEvent,
        geometry: IRoomGeometry | undefined,
    ): void {
        if (!event || !geometry) return;

        const tag = event.spriteTag;

        let planeId = 0;

        if (tag && tag.indexOf('@') >= 0)
            planeId = parseInt(tag.substr(tag.indexOf('@') + 1));

        if (planeId < 1 || planeId > this._planeParser.planeCount) {
            if (event.type === MouseEventType.ROLL_OUT) {
                this.object.model.setValue(RoomObjectVariableEnum.RoomSelectedPlane, 0);
            }

            return;
        }

        planeId--;

        const planeLocation = this._planeParser.getPlaneLocation(planeId);
        const planeLeftSide = this._planeParser.getPlaneLeftSide(planeId);
        const planeRightSide = this._planeParser.getPlaneRightSide(planeId);
        const planeNormalDirection = this._planeParser.getPlaneNormalDirection(planeId);
        const planeType = this._planeParser.getPlaneType(planeId);

        if (
            !planeLocation ||
            !planeLeftSide ||
            !planeRightSide ||
            !planeNormalDirection
        )
            return;

        const leftSideLength = planeLeftSide.length;
        const rightSideLength = planeRightSide.length;

        if (!leftSideLength || !rightSideLength) return;

        const screenX = event.screenX;
        const screenY = event.screenY;
        const screenPoint = new Point(screenX, screenY);

        const planePosition = geometry.getPlanePosition(
            screenPoint,
            planeLocation,
            planeLeftSide,
            planeRightSide,
        );

        if (!planePosition) {
            this.object.model.setValue(RoomObjectVariableEnum.RoomSelectedPlane, 0);

            return;
        }

        const hitLocation = Vector3d.product(
            planeLeftSide,
            planePosition.x / leftSideLength,
        );

        hitLocation.add(
            Vector3d.product(planeRightSide, planePosition.y / rightSideLength),
        );
        hitLocation.add(planeLocation);

        const tileX = hitLocation.x;
        const tileY = hitLocation.y;
        const tileZ = hitLocation.z;

        if (
            planePosition.x >= 0 &&
            planePosition.x < leftSideLength &&
            planePosition.y >= 0 &&
            planePosition.y < rightSideLength
        ) {
            this.object.model.setValue(RoomObjectVariableEnum.RoomSelectedX, tileX);
            this.object.model.setValue(RoomObjectVariableEnum.RoomSelectedY, tileY);
            this.object.model.setValue(RoomObjectVariableEnum.RoomSelectedZ, tileZ);
            this.object.model.setValue(
                RoomObjectVariableEnum.RoomSelectedPlane,
                planeId + 1,
            );
        } else {
            this.object.model.setValue(RoomObjectVariableEnum.RoomSelectedPlane, 0);

            return;
        }

        let eventType: string = event.type;

        if (
            eventType === MouseEventType.MOUSE_MOVE ||
            eventType === MouseEventType.ROLL_OVER
        )
            eventType = RoomObjectMouseEvent.MOUSE_MOVE;
        else if (eventType === MouseEventType.MOUSE_CLICK)
            eventType = RoomObjectMouseEvent.CLICK;
        else if (eventType === MouseEventType.MOUSE_DOWN)
            eventType = RoomObjectMouseEvent.MOUSE_DOWN;

        switch (event.type) {
            case MouseEventType.MOUSE_MOVE:
            case MouseEventType.ROLL_OVER:
            case MouseEventType.MOUSE_DOWN:
            case MouseEventType.MOUSE_CLICK: {
                if (planeType === PlaneKind.FLOOR) {
                    this.handleRoomObjectEvent(
                        new RoomObjectTileMouseEvent(
                            eventType,
                            this.object,
                            event.eventId,
                            tileX,
                            tileY,
                            tileZ,
                            event.altKey,
                            event.ctrlKey,
                            event.shiftKey,
                            event.buttonDown,
                        ),
                    );

                    return;
                }

                if (planeType === PlaneKind.WALL || planeType === PlaneKind.LANDSCAPE) {
                    let direction = 90;

                    if (planeNormalDirection) {
                        direction = planeNormalDirection.x + 90;

                        if (direction > 360) direction -= 360;
                    }

                    this.handleRoomObjectEvent(
                        new RoomObjectWallMouseEvent(
                            eventType,
                            this.object,
                            event.eventId,
                            planeLocation,
                            planeLeftSide,
                            planeRightSide,
                            (planeLeftSide.length * planePosition.x) / leftSideLength,
                            (planeRightSide.length * planePosition.y) / rightSideLength,
                            direction,
                            event.altKey,
                            event.ctrlKey,
                            event.shiftKey,
                            event.buttonDown,
                        ),
                    );

                    return;
                }

                return;
            }
        }
    }

    private updateBackgroundColor(time: number): void {
        if (!this._colorChangedTime) return;

        let color = this._color;
        let newColor = this._light;

        if (time - this._colorChangedTime >= COLOR_TRANSITION_LENGTH) {
            color = this._targetColor;
            newColor = this._targetLight;

            this._colorChangedTime = 0;
        } else {
            const offset = (time - this._colorChangedTime) / COLOR_TRANSITION_LENGTH;

            let r = (this._originalColor >> 16) & 0xff;
            let g = (this._originalColor >> 8) & 0xff;
            let b = this._originalColor & 0xff;

            r = r + (((this._targetColor >> 16) & 0xff) - r) * offset;
            g = g + (((this._targetColor >> 8) & 0xff) - g) * offset;
            b = b + ((this._targetColor & 0xff) - b) * offset;

            color = (r << 16) + (g << 8) + b;
            newColor =
                this._originalLight +
                (this._targetLight - this._originalLight) * offset;

            this._color = color;
            this._light = newColor;
        }

        this.object.model.setValue(
            RoomObjectVariableEnum.RoomBackgroundColor,
            ColorConverter.hslToRGB(
                (ColorConverter.rgbToHSL(color) & 0xffff00) + newColor,
            ),
        );
    }
}
