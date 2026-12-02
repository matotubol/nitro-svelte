import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GroupDetailsChangedMessageType = {
    guildId: number;
};

export class GroupDetailsChangedMessage implements IIncomingPacket<GroupDetailsChangedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GroupDetailsChangedMessageType {
        return {
            guildId: wrapper.readInt(),
        };
    }
}
