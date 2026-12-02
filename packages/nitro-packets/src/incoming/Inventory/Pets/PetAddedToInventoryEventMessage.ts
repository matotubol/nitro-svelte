import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPet } from './readPet';

export interface PetAddedToInventoryEventMessageType {
    pet: ReturnType<typeof readPet>;
    openInventory: boolean;
}
export class PetAddedToInventoryEventMessage implements IIncomingPacket<PetAddedToInventoryEventMessageType> {
    parse(wrapper: IMessageDataWrapper): PetAddedToInventoryEventMessageType {
        return { pet: readPet(wrapper), openInventory: wrapper.readBoolean() };
    }
}
