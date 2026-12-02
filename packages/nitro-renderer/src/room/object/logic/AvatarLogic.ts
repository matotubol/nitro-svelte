import type {
    IRoomGeometry,
    IRoomObjectModel,
    IRoomSpriteMouseEvent,
    IVector3D,
} from '@nitrodevco/nitro-api';
import {
    AvatarActionStateTypeUtilities,
    RoomObjectFurnitureActionEvent,
    RoomObjectMouseEvent,
    RoomObjectMoveEvent,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';

import { MouseEventType } from '../../../stage/interaction/MouseEventType';
import { GetTickerTime } from '../../../utils';
import {
    ObjectAvatarCarryObjectUpdateMessage,
    ObjectAvatarChatUpdateMessage,
    ObjectAvatarDanceUpdateMessage,
    ObjectAvatarDirectionUpdateMessage,
    ObjectAvatarEffectUpdateMessage,
    ObjectAvatarExpressionUpdateMessage,
    ObjectAvatarFigureUpdateMessage,
    ObjectAvatarFlatControlUpdateMessage,
    ObjectAvatarGestureUpdateMessage,
    ObjectAvatarMutedUpdateMessage,
    ObjectAvatarOwnMessage,
    ObjectAvatarPlayerValueUpdateMessage,
    ObjectAvatarPlayingGameUpdateMessage,
    ObjectAvatarPostureUpdateMessage,
    ObjectAvatarSelectedMessage,
    ObjectAvatarSignUpdateMessage,
    ObjectAvatarSleepUpdateMessage,
    ObjectAvatarTypingUpdateMessage,
    ObjectAvatarUpdateMessage,
    ObjectAvatarUseObjectUpdateMessage,
} from '../../messages';
import { MovingObjectLogic } from './MovingObjectLogic';
import { registerMessageStage, UpdateHandlerMap } from './UpdateMessageDispatch';

export class AvatarLogic extends MovingObjectLogic {
    private static MAX_HAND_ID: number = 999999999;
    private static MAX_HAND_USE_ID: number = 999;
    private static EFFECT_TYPE_SPLASH: number = 28;
    private static EFFECT_SPLASH_LENGTH: number = 500;
    private static EFFECT_TYPE_SWIM: number = 29;
    private static EFFECT_TYPE_SPLASH_DARK: number = 184;
    private static EFFECT_TYPE_SWIM_DARK: number = 185;
    // model-clearing timeouts, all legacy values
    private static GESTURE_DURATION: number = 3000;
    private static SIGN_DURATION: number = 5000;
    private static NUMBER_VALUE_DURATION: number = 3000;
    private static CARRY_DURATION: number = 1500;
    private static CARRY_USE_DELAY: number = 5000;
    private static CARRY_USE_PERIOD: number = 10000;
    private static CARRY_USE_PULSE: number = 1000;

    private _selected: boolean = false;
    private _skateTurn: number = 0;
    private _reportedLocation: IVector3D = new Vector3d();
    private _effectChangeTimeStamp: number = 0;
    private _newEffect: number = 0;
    private _blinkingStartTimestamp: number =
        GetTickerTime() + this.randomBlinkStartTimestamp();
    private _blinkingEndTimestamp: number = 0;
    private _talkingEndTimestamp: number = 0;
    private _talkingPauseStartTimestamp: number = 0;
    private _talkingPauseEndTimestamp: number = 0;
    private _carryObjectStartTimestamp: number = 0;
    private _carryObjectEndTimestamp: number = 0;
    private _allowUseCarryObject: boolean = false;
    private _animationEndTimestamp: number = 0;
    private _signEndTimestamp: number = 0;
    private _gestureEndTimestamp: number = 0;
    private _numberValueEndTimestamp: number = 0;

    public override getEventTypes(): string[] {
        return this.mergeTypes(super.getEventTypes(), [
            RoomObjectMouseEvent.CLICK,
            RoomObjectMouseEvent.DOUBLE_CLICK,
            RoomObjectMouseEvent.MOUSE_ENTER,
            RoomObjectMouseEvent.MOUSE_LEAVE,
            RoomObjectMoveEvent.POSITION_CHANGED,
            RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
            RoomObjectFurnitureActionEvent.MOUSE_ARROW,
        ]);
    }

    public override dispose(): void {
        if (this._selected)
            this.handleRoomObjectEvent(
                new RoomObjectMoveEvent(
                    RoomObjectMoveEvent.OBJECT_REMOVED,
                    this.object,
                ),
            );

        super.dispose();

        this._reportedLocation = null!;
    }

    public override update(time: number): void {
        super.update(time);

        if (this._selected) this.reportLocationChange();

        // The room sends the landing facing. Draw the four eighth-turns leading
        // into it without rotating the room object or changing its travel vector.
        const turn = (Math.round(4 * this.arcProgress) - 4) * 45;
        if (turn !== this._skateTurn) {
            this._skateTurn = turn;
            this.object.model.setValue(RoomObjectVariableEnum.FigureSkateTurn, turn);
        }
        this.updateModel(this.time, this.object.model);
    }

    // selected avatars stream POSITION_CHANGED whenever their location moves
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

    private applyCarriedObject(message: ObjectAvatarCarryObjectUpdateMessage): void {
        this.object.model.setValue(
            RoomObjectVariableEnum.FigureCarryObject,
            message.itemType,
        );
        this.object.model.setValue(RoomObjectVariableEnum.FigureUseObject, 0);

        if (message.itemType === 0) {
            this._carryObjectStartTimestamp = 0;
            this._carryObjectEndTimestamp = 0;
            this._allowUseCarryObject = false;

            return;
        }

        this._carryObjectStartTimestamp = this.time;

        // small ids are hand items (usable below the use cap); large ids expire
        if (message.itemType < AvatarLogic.MAX_HAND_ID) {
            this._carryObjectEndTimestamp = 0;
            this._allowUseCarryObject = message.itemType <= AvatarLogic.MAX_HAND_USE_ID;
        } else {
            this._carryObjectEndTimestamp =
                this._carryObjectStartTimestamp + AvatarLogic.CARRY_DURATION;
            this._allowUseCarryObject = false;
        }
    }

    static {
        const model = (logic: AvatarLogic) => logic.object.model;

        const handlers = new UpdateHandlerMap<AvatarLogic>()
            .on(ObjectAvatarPostureUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigurePosture,
                    message.postureType,
                );
                model(logic).setValue(
                    RoomObjectVariableEnum.FigurePostureParameter,
                    message.parameter,
                );
            })
            .on(ObjectAvatarChatUpdateMessage, (logic, message) => {
                model(logic).setValue(RoomObjectVariableEnum.FigureTalk, 1);

                logic._talkingEndTimestamp = logic.time + message.numberOfWords * 1000;
            })
            .on(ObjectAvatarTypingUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureIsTyping,
                    message.isTyping ? 1 : 0,
                ),
            )
            .on(ObjectAvatarMutedUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureIsMuted,
                    message.isMuted ? 1 : 0,
                ),
            )
            .on(ObjectAvatarPlayingGameUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureIsPlayingGame,
                    message.isPlayingGame ? 1 : 0,
                ),
            )
            .on(ObjectAvatarUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.HeadDirection,
                    message.headDirection,
                );
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureCanStandUp,
                    message.canStandUp,
                );
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureVerticalOffset,
                    message.baseY,
                );
            })
            .on(ObjectAvatarDirectionUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.HeadDirection,
                    message.headDirction,
                ),
            )
            .on(ObjectAvatarGestureUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureGesture,
                    message.gesture,
                );

                logic._gestureEndTimestamp = logic.time + AvatarLogic.GESTURE_DURATION;
            })
            .on(ObjectAvatarExpressionUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureExpression,
                    message.expressionType,
                );

                logic._animationEndTimestamp =
                    AvatarActionStateTypeUtilities.getExpressionTimeout(
                        model(logic).getValue<number>(
                            RoomObjectVariableEnum.FigureExpression,
                        ),
                    );

                if (logic._animationEndTimestamp > -1)
                    logic._animationEndTimestamp += logic.time;
            })
            .on(ObjectAvatarDanceUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureDance,
                    message.danceStyle,
                ),
            )
            .on(ObjectAvatarSleepUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureSleep,
                    message.isSleeping ? 1 : 0,
                );

                if (message.isSleeping) logic._blinkingStartTimestamp = -1;
                else
                    logic._blinkingStartTimestamp =
                        logic.time + logic.randomBlinkStartTimestamp();
            })
            .on(ObjectAvatarPlayerValueUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureNumberValue,
                    message.value,
                );

                logic._numberValueEndTimestamp =
                    logic.time + AvatarLogic.NUMBER_VALUE_DURATION;
            })
            .on(ObjectAvatarEffectUpdateMessage, (logic, message) =>
                logic.updateAvatarEffect(
                    message.effect,
                    message.delayMilliseconds,
                    model(logic),
                ),
            )
            .on(ObjectAvatarCarryObjectUpdateMessage, (logic, message) =>
                logic.applyCarriedObject(message),
            )
            .on(ObjectAvatarUseObjectUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureUseObject,
                    message.itemType,
                ),
            )
            .on(ObjectAvatarSignUpdateMessage, (logic, message) => {
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureSign,
                    message.signType,
                );

                logic._signEndTimestamp = logic.time + AvatarLogic.SIGN_DURATION;
            })
            .on(ObjectAvatarFlatControlUpdateMessage, (logic, message) =>
                model(logic).setValue(
                    RoomObjectVariableEnum.FigureFlatControl,
                    message.level,
                ),
            )
            .on(ObjectAvatarFigureUpdateMessage, (logic, message) => {
                model(logic).setValue(RoomObjectVariableEnum.Figure, message.figure);
                model(logic).setValue(RoomObjectVariableEnum.Gender, message.gender);
            })
            .on(ObjectAvatarSelectedMessage, (logic, message) => {
                logic._selected = message.selected;
                logic._reportedLocation = new Vector3d();
            })
            .on(ObjectAvatarOwnMessage, logic =>
                model(logic).setValue(RoomObjectVariableEnum.OwnUser, 1),
            );

        registerMessageStage(AvatarLogic, (logic, message, next) => {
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
                eventType = RoomObjectMouseEvent.DOUBLE_CLICK;
                break;
            case MouseEventType.ROLL_OVER:
                eventType = RoomObjectMouseEvent.MOUSE_ENTER;

                this.object.model.setValue(RoomObjectVariableEnum.FigureHighlight, 1);

                this.handleRoomObjectEvent(
                    new RoomObjectFurnitureActionEvent(
                        RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
                        this.object,
                    ), // this is used to change cursor
                );
                break;
            case MouseEventType.ROLL_OUT:
                eventType = RoomObjectMouseEvent.MOUSE_LEAVE;

                this.object.model.setValue(RoomObjectVariableEnum.FigureHighlight, 0);

                this.handleRoomObjectEvent(
                    new RoomObjectFurnitureActionEvent(
                        RoomObjectFurnitureActionEvent.MOUSE_ARROW,
                        this.object,
                    ), // this is used to change cursor
                );
                break;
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
        this.updateTalking(time, model);

        if (this._animationEndTimestamp > 0 && time > this._animationEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureExpression, 0);

            this._animationEndTimestamp = 0;
        }

        if (this._gestureEndTimestamp > 0 && time > this._gestureEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureGesture, 0);

            this._gestureEndTimestamp = 0;
        }

        if (this._signEndTimestamp > 0 && time > this._signEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureSign, -1);

            this._signEndTimestamp = 0;
        }

        this.updateCarriedObject(time, model);
        this.updateBlinking(time, model);

        if (this._effectChangeTimeStamp > 0 && time > this._effectChangeTimeStamp) {
            model.setValue(RoomObjectVariableEnum.FigureEffect, this._newEffect);

            this._effectChangeTimeStamp = 0;
        }

        if (this._numberValueEndTimestamp > 0 && time > this._numberValueEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureNumberValue, 0);

            this._numberValueEndTimestamp = 0;
        }
    }

    // talk animation with randomized pauses while the chat timeout runs
    private updateTalking(time: number, model: IRoomObjectModel): void {
        if (this._talkingEndTimestamp <= 0) return;

        if (time > this._talkingEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureTalk, 0);

            this._talkingEndTimestamp = 0;
            this._talkingPauseStartTimestamp = 0;
            this._talkingPauseEndTimestamp = 0;
        } else if (
            !this._talkingPauseEndTimestamp &&
            !this._talkingPauseStartTimestamp
        ) {
            this._talkingPauseStartTimestamp =
                time + this.randomTalkingPauseStartTimestamp();
            this._talkingPauseEndTimestamp =
                this._talkingPauseStartTimestamp +
                this.randomTalkingPauseEndTimestamp();
        } else if (
            this._talkingPauseStartTimestamp > 0 &&
            time > this._talkingPauseStartTimestamp
        ) {
            model.setValue(RoomObjectVariableEnum.FigureTalk, 0);

            this._talkingPauseStartTimestamp = 0;
        } else if (
            this._talkingPauseEndTimestamp > 0 &&
            time > this._talkingPauseEndTimestamp
        ) {
            model.setValue(RoomObjectVariableEnum.FigureTalk, 1);

            this._talkingPauseEndTimestamp = 0;
        }
    }

    // expiring carry items drop; usable hand items pulse the use pose periodically
    private updateCarriedObject(time: number, model: IRoomObjectModel): void {
        if (this._carryObjectEndTimestamp > 0 && time > this._carryObjectEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureCarryObject, 0);
            model.setValue(RoomObjectVariableEnum.FigureUseObject, 0);

            this._carryObjectStartTimestamp = 0;
            this._carryObjectEndTimestamp = 0;
            this._allowUseCarryObject = false;
        }

        if (this._allowUseCarryObject) {
            if (time - this._carryObjectStartTimestamp > AvatarLogic.CARRY_USE_DELAY) {
                if (
                    (time - this._carryObjectStartTimestamp) %
                        AvatarLogic.CARRY_USE_PERIOD <
                    AvatarLogic.CARRY_USE_PULSE
                ) {
                    model.setValue(RoomObjectVariableEnum.FigureUseObject, 1);
                } else {
                    model.setValue(RoomObjectVariableEnum.FigureUseObject, 0);
                }
            }
        }
    }

    private updateBlinking(time: number, model: IRoomObjectModel): void {
        if (this._blinkingStartTimestamp > -1 && time > this._blinkingStartTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureBlink, 1);

            this._blinkingStartTimestamp = time + this.randomBlinkStartTimestamp();
            this._blinkingEndTimestamp = time + this.randomBlinkEndTimestamp();
        }

        if (this._blinkingEndTimestamp > 0 && time > this._blinkingEndTimestamp) {
            model.setValue(RoomObjectVariableEnum.FigureBlink, 0);

            this._blinkingEndTimestamp = 0;
        }
    }

    private updateAvatarEffect(
        effect: number,
        delay: number,
        model: IRoomObjectModel,
    ): void {
        if (effect === AvatarLogic.EFFECT_TYPE_SPLASH) {
            this._effectChangeTimeStamp =
                GetTickerTime() + AvatarLogic.EFFECT_SPLASH_LENGTH;
            this._newEffect = AvatarLogic.EFFECT_TYPE_SWIM;
        } else if (effect === AvatarLogic.EFFECT_TYPE_SPLASH_DARK) {
            this._effectChangeTimeStamp =
                GetTickerTime() + AvatarLogic.EFFECT_SPLASH_LENGTH;
            this._newEffect = AvatarLogic.EFFECT_TYPE_SWIM_DARK;
        } else if (
            model.getValue<number>(RoomObjectVariableEnum.FigureEffect) ===
            AvatarLogic.EFFECT_TYPE_SWIM
        ) {
            this._effectChangeTimeStamp =
                GetTickerTime() + AvatarLogic.EFFECT_SPLASH_LENGTH;
            this._newEffect = effect;

            effect = AvatarLogic.EFFECT_TYPE_SPLASH;
        } else if (
            model.getValue<number>(RoomObjectVariableEnum.FigureEffect) ===
            AvatarLogic.EFFECT_TYPE_SWIM_DARK
        ) {
            this._effectChangeTimeStamp =
                GetTickerTime() + AvatarLogic.EFFECT_SPLASH_LENGTH;
            this._newEffect = effect;

            effect = AvatarLogic.EFFECT_TYPE_SPLASH_DARK;
        } else if (delay === 0) {
            this._effectChangeTimeStamp = 0;
        } else {
            this._effectChangeTimeStamp = GetTickerTime() + delay;
            this._newEffect = effect;

            return;
        }

        model.setValue(RoomObjectVariableEnum.FigureEffect, effect);
    }

    private randomTalkingPauseStartTimestamp(): number {
        return 100 + Math.random() * 200;
    }

    private randomTalkingPauseEndTimestamp(): number {
        return 75 + Math.random() * 75;
    }

    private randomBlinkStartTimestamp(): number {
        return 4500 + Math.random() * 1000;
    }

    private randomBlinkEndTimestamp(): number {
        return 50 + Math.random() * 200;
    }
}
