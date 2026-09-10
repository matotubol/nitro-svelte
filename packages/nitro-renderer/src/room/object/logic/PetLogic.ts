import type {
    IAssetData,
    IRoomGeometry,
    IRoomObjectModel,
    IRoomSpriteMouseEvent,
    IVector3D,
} from '@nitrodevco/nitro-api';
import {
    PetType,
    RoomObjectFurnitureActionEvent,
    RoomObjectMouseEvent,
    RoomObjectMoveEvent,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';

import { PetFigureData } from '../../../session';
import { MouseEventType } from '../../../stage/interaction/MouseEventType';
import {
    ObjectAvatarChatUpdateMessage,
    ObjectAvatarDirectionUpdateMessage,
    ObjectAvatarExperienceUpdateMessage,
    ObjectAvatarFigureUpdateMessage,
    ObjectAvatarPetGestureUpdateMessage,
    ObjectAvatarPostureUpdateMessage,
    ObjectAvatarSelectedMessage,
    ObjectAvatarSleepUpdateMessage,
    ObjectAvatarUpdateMessage,
} from '../../messages';
import { MovingObjectLogic } from './MovingObjectLogic';
import { registerMessageStage, UpdateHandlerMap } from './UpdateMessageDispatch';

export class PetLogic extends MovingObjectLogic {
    private static GESTURE_DURATION: number = 3000;

    private _selected: boolean = false;
    private _reportedLocation: IVector3D = new Vector3d();
    private _directions: number[] = [];
    private _talkingEndTimestamp: number = 0;
    private _gestureEndTimestamp: number = 0;

    public override getEventTypes(): string[] {
        return this.mergeTypes(super.getEventTypes(), [
            RoomObjectMouseEvent.CLICK,
            RoomObjectMoveEvent.POSITION_CHANGED,
            RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
            RoomObjectFurnitureActionEvent.MOUSE_ARROW,
        ]);
    }

    public override initialize(asset: IAssetData | undefined): void {
        if (!asset) return;

        if (asset.logic) {
            if (asset.logic.model) {
                const directions = asset.logic.model.directions;

                if (directions && directions.length) {
                    for (const direction of directions)
                        this._directions.push(direction);

                    // legacy quirk kept: default (lexicographic) sort, unlike furniture
                    this._directions.sort();
                }
            }
        }

        this.object.model.setValue(
            RoomObjectVariableEnum.PetAllowedDirections,
            this._directions,
        );
    }

    // OBJECT_REMOVED must fire while this.object is still set, so the super call
    // (which releases listeners and nulls the object) comes last
    public override dispose(): void {
        if (this._selected)
            this.handleRoomObjectEvent(
                new RoomObjectMoveEvent(
                    RoomObjectMoveEvent.OBJECT_REMOVED,
                    this.object,
                ),
            );

        this._directions = null!;
        this._reportedLocation = null!;

        super.dispose();
    }

    public override update(time: number): void {
        super.update(time);

        if (this._selected) this.reportLocationChange();

        this.updateModel(time, this.object.model);
    }

    // selected pets stream POSITION_CHANGED whenever their location moves
    private reportLocationChange(): void {
        const location = this.object.getLocation();

        if (
            this._reportedLocation &&
            this._reportedLocation.x === location.x &&
            this._reportedLocation.y === location.y &&
            this._reportedLocation.z === location.z
        )
            return;

        if (!this._reportedLocation) this._reportedLocation = new Vector3d();

        this._reportedLocation.assign(location);

        this.handleRoomObjectEvent(
            new RoomObjectMoveEvent(RoomObjectMoveEvent.POSITION_CHANGED, this.object),
        );
    }

    private applyFigure(message: ObjectAvatarFigureUpdateMessage): void {
        const petFigureData = new PetFigureData(message.figure);
        const model = this.object.model;

        model.setValue(RoomObjectVariableEnum.Figure, message.figure);
        model.setValue(RoomObjectVariableEnum.Race, message.subType);
        model.setValue(RoomObjectVariableEnum.PetPaletteIndex, petFigureData.paletteId);
        model.setValue(RoomObjectVariableEnum.PetColor, petFigureData.color);
        model.setValue(RoomObjectVariableEnum.PetType, petFigureData.typeId);
        model.setValue(
            RoomObjectVariableEnum.PetCustomLayerIds,
            petFigureData.customLayerIds,
        );
        model.setValue(
            RoomObjectVariableEnum.PetCustomPartsIds,
            petFigureData.customPartIds,
        );
        model.setValue(
            RoomObjectVariableEnum.PetCustomPaletteIds,
            petFigureData.customPaletteIds,
        );
        model.setValue(RoomObjectVariableEnum.PetIsRiding, message.isRiding ? 1 : 0);
    }

    static {
        const model = (logic: PetLogic) => logic.object.model;

        const handlers = new UpdateHandlerMap<PetLogic>()
            .on(ObjectAvatarUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.HeadDirection,
                    message.headDirection,
                ),
            )
            .on(ObjectAvatarDirectionUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.HeadDirection,
                    message.headDirction,
                ),
            )
            .on(ObjectAvatarFigureUpdateMessage, (logic, message) =>
                logic.applyFigure(message),
            )
            .on(ObjectAvatarPostureUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigurePosture,
                    message.postureType,
                ),
            )
            .on(ObjectAvatarChatUpdateMessage, (logic, message) => {
                model(logic).setValue(RoomObjectVariableEnum.FigureTalk, 1);

                logic._talkingEndTimestamp = logic.time + message.numberOfWords * 1000;
            })
            .on(ObjectAvatarSleepUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureSleep,
                    message.isSleeping ? 1 : 0,
                ),
            )
            .on(ObjectAvatarPetGestureUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureGesture,
                    message.gesture,
                );

                logic._gestureEndTimestamp = logic.time + PetLogic.GESTURE_DURATION;
            })
            .on(ObjectAvatarSelectedMessage, (logic, message) => {
                logic._selected = message.selected;
                logic._reportedLocation = new Vector3d();
            })
            .on(ObjectAvatarExperienceUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureExperienceTimestamp,
                    logic.time,
                );
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureGainedExperience,
                    message.gainedExperience,
                );
            });

        registerMessageStage(PetLogic, (logic, message, next) => {
            if (!message) return;

            // legacy quirk: the moving/base stages ran first (super-first override)
            next(message);

            handlers.dispatch(logic, message);
        });
    }

    public override mouseEvent(
        event: IRoomSpriteMouseEvent,
        geometry: IRoomGeometry | undefined,
    ): void {
        if (!event || !geometry) return;

        let eventType = event.type;

        switch (eventType) {
            case MouseEventType.MOUSE_CLICK:
                eventType = RoomObjectMouseEvent.CLICK;
                break;
            case MouseEventType.DOUBLE_CLICK:
                break;
            // pets are always clickable: claim/release the pointer cursor like avatars
            case MouseEventType.ROLL_OVER:
                this.handleRoomObjectEvent(
                    new RoomObjectFurnitureActionEvent(
                        RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
                        this.object,
                    ),
                );
                break;
            case MouseEventType.ROLL_OUT:
                this.handleRoomObjectEvent(
                    new RoomObjectFurnitureActionEvent(
                        RoomObjectFurnitureActionEvent.MOUSE_ARROW,
                        this.object,
                    ),
                );
                break;
            case MouseEventType.MOUSE_DOWN: {
                const petType = this.object.model.getValue<number>(
                    RoomObjectVariableEnum.PetType,
                );

                if (petType === PetType.MONSTERPLANT)
                    this.handleRoomObjectEvent(
                        new RoomObjectMouseEvent(
                            RoomObjectMouseEvent.MOUSE_DOWN,
                            this.object,
                            event.eventId,
                            event.altKey,
                            event.ctrlKey,
                            event.shiftKey,
                            event.buttonDown,
                        ),
                    );

                break;
            }
        }

        this.handleRoomObjectEvent(
            new RoomObjectMouseEvent(
                eventType,
                this.object,
                event.eventId,
                event.altKey,
                event.ctrlKey,
                event.shiftKey,
                event.buttonDown,
            ),
        );
    }

    private updateModel(time: number, model: IRoomObjectModel): void {
        if (this._gestureEndTimestamp > 0 && time > this._gestureEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureGesture, null);

            this._gestureEndTimestamp = 0;
        }

        if (this._talkingEndTimestamp > 0) {
            if (time > this._talkingEndTimestamp) {
                model.setValue(RoomObjectVariableEnum.FigureTalk, 0);

                this._talkingEndTimestamp = 0;
            }
        }
    }
}
