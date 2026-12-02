import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../codec/readPacketList';

export interface PerkAllowancesMessageType {
    perks: { code: string; errorMessage: string; allowed: boolean }[];
}

export class PerkAllowancesMessage implements IIncomingPacket<PerkAllowancesMessageType> {
    parse(wrapper: IMessageDataWrapper): PerkAllowancesMessageType {
        return {
            perks: readPacketList(wrapper, row => ({
                code: row.readString(),
                errorMessage: row.readString(),
                allowed: row.readBoolean(),
            })),
        };
    }
}
