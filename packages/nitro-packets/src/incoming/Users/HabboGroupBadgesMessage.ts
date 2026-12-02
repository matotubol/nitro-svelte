import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../codec/readPacketList';

const readBadge = (wrapper: IMessageDataWrapper) => ({
    guildId: wrapper.readInt(),
    badgeCode: wrapper.readString(),
});

export type HabboGroupBadgesMessageType = {
    guilds: { guildId: number; badgeCode: string }[];
};

export class HabboGroupBadgesMessage implements IIncomingPacket<HabboGroupBadgesMessageType> {
    public parse(wrapper: IMessageDataWrapper): HabboGroupBadgesMessageType {
        return {
            guilds: readPacketList(wrapper, readBadge),
        };
    }
}
