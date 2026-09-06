import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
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
        const userId = wrapper.readInt();
        const count = wrapper.readInt();
        const entries: RelationshipStatusInfoEventMessageType['entries'] = [];
        for (let index = 0; index < count; index++)
            entries.push({
                type: wrapper.readInt(),
                count: wrapper.readInt(),
                userId: wrapper.readInt(),
                name: wrapper.readString(),
                figure: wrapper.readString(),
            });
        return { userId, entries };
    }
}
