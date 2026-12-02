import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildBadgePart,
} from '@nitrodevco/nitro-api';
import { readGuildRoom, readGuildBadgePart } from '../../codec/guilds/guildRecords';
import { readPacketList } from '../../codec/readPacketList';

export type GuildCreationInfoMessageType = {
    costInCredits: number;
    ownedRooms: ReturnType<typeof readGuildRoom>[];
    badgeParts: GuildBadgePart[];
    /** Turbo's per-player eligibility. The original server ends after the badge. */
    needsClub?: boolean;
};

export class GuildCreationInfoMessage implements IIncomingPacket<GuildCreationInfoMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildCreationInfoMessageType {
        return {
            costInCredits: wrapper.readInt(),
            ownedRooms: readPacketList(wrapper, readGuildRoom),
            badgeParts: readPacketList(wrapper, readGuildBadgePart),
            ...(wrapper.bytesAvailable ? { needsClub: wrapper.readBoolean() } : {}),
        };
    }
}
