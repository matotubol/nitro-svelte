import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export interface BotRemovedFromInventoryEventMessageType {
    botId: number;
}
export class BotRemovedFromInventoryEventMessage implements IIncomingPacket<BotRemovedFromInventoryEventMessageType> {
    parse(wrapper: IMessageDataWrapper): BotRemovedFromInventoryEventMessageType {
        return { botId: wrapper.readInt() };
    }
}
