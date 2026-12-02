import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildInfo,
} from '@nitrodevco/nitro-api';
import { readGuildInfo } from '../../codec/guilds/guildRecords';
import { readPacketList } from '../../codec/readPacketList';

export type ExtendedProfileMessageType = {
    userId: number;
    userName: string;
    figure: string;
    motto: string;
    creationDate: string;
    achievementScore: number;
    friendCount: number;
    isFriend: boolean;
    isFriendRequestSent: boolean;
    isOnline: boolean;
    onlineStatus: 0 | 1 | 2;
    guilds: GuildInfo[];
    lastAccessSinceInSeconds: number;
    openProfileWindow: boolean;
    isHidden: boolean;
    accountLevel: number;
    integerField24: number;
    starGemCount: number;
    booleanField26: boolean;
    booleanField27: boolean;
    badgeSummary?: {
        total: number;
        achievementLevel: number;
        rarities: { rarity: number; count: number }[];
        rank: number;
    };
};

export class ExtendedProfileMessage implements IIncomingPacket<ExtendedProfileMessageType> {
    public parse(wrapper: IMessageDataWrapper): ExtendedProfileMessageType {
        const identity = {
            userId: wrapper.readInt(),
            userName: wrapper.readString(),
            figure: wrapper.readString(),
            motto: wrapper.readString(),
            creationDate: wrapper.readString(),
            achievementScore: wrapper.readInt(),
            friendCount: wrapper.readInt(),
            isFriend: wrapper.readBoolean(),
            isFriendRequestSent: wrapper.readBoolean(),
        };
        const onlineStatus = wrapper.readByte();
        if (onlineStatus !== 0 && onlineStatus !== 1 && onlineStatus !== 2)
            throw new RangeError('Invalid profile online status');
        return {
            ...identity,
            onlineStatus,
            isOnline: onlineStatus === 1,
            guilds: readPacketList(wrapper, readGuildInfo),
            lastAccessSinceInSeconds: wrapper.readInt(),
            openProfileWindow: wrapper.readBoolean(),
            isHidden: wrapper.readBoolean(),
            accountLevel: wrapper.readInt(),
            integerField24: wrapper.readInt(),
            starGemCount: wrapper.readInt(),
            booleanField26: wrapper.readBoolean(),
            booleanField27: wrapper.readBoolean(),
            ...(wrapper.bytesAvailable
                ? {
                      badgeSummary: {
                          total: wrapper.readInt(),
                          achievementLevel: wrapper.readInt(),
                          rarities: readPacketList(wrapper, row => ({
                              rarity: row.readByte(),
                              count: row.readInt(),
                          })),
                          rank: wrapper.readInt(),
                      },
                  }
                : {}),
        };
    }
}
