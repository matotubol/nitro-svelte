import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { parseBadge } from './parseBadge';
import type { BadgeData } from './parseBadge';

export type BadgeReceivedEventMessageType = BadgeData;

export class BadgeReceivedEventMessage implements IIncomingPacket<BadgeReceivedEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): BadgeReceivedEventMessageType {
        return parseBadge(wrapper);
    }
}
