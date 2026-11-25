import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type RespectNotificationMessageType = { userId: number; respectTotal: number };
export class RespectNotificationMessage implements IIncomingPacket<RespectNotificationMessageType> {
    parse(wrapper: IMessageDataWrapper): RespectNotificationMessageType {
        return { userId: wrapper.readInt(), respectTotal: wrapper.readInt() };
    }
}
