import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export interface PetRemovedFromInventoryEventMessageType {
    petId: number;
}
export class PetRemovedFromInventoryEventMessage implements IIncomingPacket<PetRemovedFromInventoryEventMessageType> {
    parse(wrapper: IMessageDataWrapper): PetRemovedFromInventoryEventMessageType {
        return { petId: wrapper.readInt() };
    }
}
