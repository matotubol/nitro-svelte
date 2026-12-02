import type {
    IAssetData,
    IParticleSystem,
    IRoomGeometry,
    IRoomObjectUpdateMessage,
    IRoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import {
    RoomObjectFurnitureActionEvent,
    RoomObjectVariableEnum,
    RoomObjectWidgetRequestEvent,
} from '@nitrodevco/nitro-api';

import { MouseEventType } from '../../../../stage/interaction/MouseEventType';
import { ObjectModelDataUpdateMessage } from '../../../messages';
import { FurnitureLogic } from './FurnitureLogic';

export class FurniturePresentLogic extends FurnitureLogic {
    public override getEventTypes(): string[] {
        return this.mergeTypes(super.getEventTypes(), [
            RoomObjectWidgetRequestEvent.PRESENT,
        ]);
    }

    public override initialize(asset: IAssetData | undefined): void {
        super.initialize(asset);

        if (asset?.logic?.particleSystems)
            this.object.model.setValue<IParticleSystem[]>(
                RoomObjectVariableEnum.FurnitureFireworksData,
                asset.logic.particleSystems,
            );
    }

    public override processUpdateMessage(message: IRoomObjectUpdateMessage): void {
        super.processUpdateMessage(message);

        if (message instanceof ObjectModelDataUpdateMessage) {
            if (
                message.numberKey ===
                RoomObjectVariableEnum.FurnitureDisablePickingAnimation.toString()
            ) {
                this.object.model.setValue(
                    RoomObjectVariableEnum.FurnitureDisablePickingAnimation,
                    message.numberValue,
                );
            }
        }
    }

    public override mouseEvent(
        event: IRoomSpriteMouseEvent,
        geometry: IRoomGeometry | undefined,
    ): void {
        if (!event || !geometry) return;

        switch (event.type) {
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
        }

        super.mouseEvent(event, geometry);
    }

    public override useObject(): void {
        this.handleRoomObjectEvent(
            new RoomObjectWidgetRequestEvent(
                RoomObjectWidgetRequestEvent.PRESENT,
                this.object,
            ),
        );
    }
}
