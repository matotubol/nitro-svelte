import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../../codec/readPacketList';
import { readBot } from './readBot';

export interface BotInventoryEventMessageType {
    bots: ReturnType<typeof readBot>[];
}
export class BotInventoryEventMessage implements IIncomingPacket<BotInventoryEventMessageType> {
    parse(wrapper: IMessageDataWrapper): BotInventoryEventMessageType {
        return { bots: readPacketList(wrapper, readBot) };
    }
}
