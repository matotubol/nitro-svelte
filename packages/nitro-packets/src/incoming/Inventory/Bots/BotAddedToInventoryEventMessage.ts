import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readBot } from './readBot';

export interface BotAddedToInventoryEventMessageType {
    bot: ReturnType<typeof readBot>;
    openInventory: boolean;
}
export class BotAddedToInventoryEventMessage implements IIncomingPacket<BotAddedToInventoryEventMessageType> {
    parse(wrapper: IMessageDataWrapper): BotAddedToInventoryEventMessageType {
        return { bot: readBot(wrapper), openInventory: wrapper.readBoolean() };
    }
}
