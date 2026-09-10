import { type IAssetData, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';

import { ObjectTileCursorUpdateMessage } from '../../messages';
import { RoomObjectLogicBase } from './RoomObjectLogicBase';
import { registerMessageStage } from './UpdateMessageDispatch';

export class TileCursorLogic extends RoomObjectLogicBase {
    private static CURSOR_VISIBLE_STATE: number = 0;
    private static CURSOR_HIDDEN_STATE: number = 1;
    private static CURSOR_HEIGHT_STATE: number = 6;

    private _lastEventId: number = -1;
    private _isHidden: boolean = false;

    public override initialize(_data: IAssetData): void {
        this.object.model.setValue(RoomObjectVariableEnum.FurnitureAlphaMultiplier, 1);

        this.object.setState(TileCursorLogic.CURSOR_HIDDEN_STATE, 0);
    }

    private applyCursorState(message: ObjectTileCursorUpdateMessage): void {
        if (this._isHidden) {
            this.object.setState(TileCursorLogic.CURSOR_HIDDEN_STATE, 0);
        } else if (!message.visible) {
            this.object.setState(TileCursorLogic.CURSOR_HIDDEN_STATE, 0);
        } else {
            this.object.model.setValue(
                RoomObjectVariableEnum.TileCursorHeight,
                message.height,
            );

            this.object.setState(
                message.height > 0.8
                    ? TileCursorLogic.CURSOR_HEIGHT_STATE
                    : TileCursorLogic.CURSOR_VISIBLE_STATE,
            );
        }

        this._lastEventId = message.sourceEventId;
    }

    static {
        // legacy quirk kept: only tile-cursor messages flow, and repeats of the
        // same source event are dropped before anything runs
        registerMessageStage(TileCursorLogic, (logic, message, next) => {
            if (
                !message ||
                !(message instanceof ObjectTileCursorUpdateMessage) ||
                (logic._lastEventId && logic._lastEventId === message.sourceEventId)
            )
                return;

            if (message.toggleVisibility) logic._isHidden = !logic._isHidden;

            // base stage applies the cursor's location before the state resolves
            next(message);

            logic.applyCursorState(message);
        });
    }
}
