import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../codec/readPacketList';

export type RelationshipStatusInfoEventMessageType = {
    userId: number;
    entries: {
        type: number;
        count: number;
        userId: number;
        name: string;
        figure: string;
    }[];
};
/** Field order matches Turbo.Protocol's RelationshipStatusInfoEvent serializer. */
export class RelationshipStatusInfoEventMessage implements IIncomingPacket<RelationshipStatusInfoEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): RelationshipStatusInfoEventMessageType {
        return {
            userId: wrapper.readInt(),
            entries: readPacketList(wrapper, row => ({
                type: row.readInt(),
                count: row.readInt(),
                userId: row.readInt(),
                name: row.readString(),
                figure: row.readString(),
            })),
        };
    }
}
