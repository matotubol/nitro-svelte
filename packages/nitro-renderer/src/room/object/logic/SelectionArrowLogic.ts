import type { IAssetData } from '@nitrodevco/nitro-api';
import { RoomObjectVariableEnum } from '@nitrodevco/nitro-api';

import { ObjectVisibilityUpdateMessage } from '../../messages';
import { RoomObjectLogicBase } from './RoomObjectLogicBase';
import { registerMessageStage, UpdateHandlerMap } from './UpdateMessageDispatch';

export class SelectionArrowLogic extends RoomObjectLogicBase {
    public override initialize(_data: IAssetData): void {
        this.object.model.setValue(RoomObjectVariableEnum.FurnitureAlphaMultiplier, 1);

        this.object.setState(1, 0);
    }

    private applyVisibility(message: ObjectVisibilityUpdateMessage): void {
        switch (message.type) {
            case ObjectVisibilityUpdateMessage.ENABLED:
                this.object.setState(0, 0);
                break;
            case ObjectVisibilityUpdateMessage.DISABLED:
                this.object.setState(1, 0);
                break;
        }
    }

    static {
        const handlers = new UpdateHandlerMap<SelectionArrowLogic>().on(
            ObjectVisibilityUpdateMessage,
            (logic, message) => logic.applyVisibility(message),
        );

        registerMessageStage(SelectionArrowLogic, (logic, message, next) => {
            if (!message) return;

            // legacy quirk: base ran first (super-first override)
            next(message);

            handlers.dispatch(logic, message);
        });
    }
}
