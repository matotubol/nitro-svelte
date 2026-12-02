import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../../codec/readPacketList';

export function readPet(wrapper: IMessageDataWrapper) {
    const id = wrapper.readInt();
    const name = wrapper.readString();
    const typeId = wrapper.readInt();
    const paletteId = wrapper.readInt();
    const color = wrapper.readString();
    const breedId = wrapper.readInt();
    const parts = readPacketList(wrapper, row => ({
        layerId: row.readInt(),
        partId: row.readInt(),
        paletteId: row.readInt(),
    }));
    return {
        id,
        name,
        typeId,
        paletteId,
        color,
        breedId,
        parts,
        level: wrapper.readInt(),
        rarityLevel: wrapper.readInt(),
    };
}
