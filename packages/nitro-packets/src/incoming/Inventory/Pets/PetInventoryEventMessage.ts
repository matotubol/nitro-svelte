import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../../codec/readPacketList';
import { readPet } from './readPet';

export interface PetInventoryEventMessageType {
    totalFragments: number;
    fragmentNo: number;
    pets: ReturnType<typeof readPet>[];
}
export class PetInventoryEventMessage implements IIncomingPacket<PetInventoryEventMessageType> {
    parse(wrapper: IMessageDataWrapper): PetInventoryEventMessageType {
        const totalFragments = wrapper.readInt();
        const fragmentNo = wrapper.readInt();
        if (totalFragments < 1 || fragmentNo < 0 || fragmentNo >= totalFragments)
            throw new RangeError('Invalid pet inventory fragment');
        return { totalFragments, fragmentNo, pets: readPacketList(wrapper, readPet) };
    }
}
