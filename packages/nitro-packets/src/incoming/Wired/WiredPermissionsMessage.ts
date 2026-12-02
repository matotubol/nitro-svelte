import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export interface WiredPermissionsMessageType {
    canModify: boolean;
    canRead: boolean;
}

export class WiredPermissionsMessage implements IIncomingPacket<WiredPermissionsMessageType> {
    parse(wrapper: IMessageDataWrapper): WiredPermissionsMessageType {
        return { canModify: wrapper.readBoolean(), canRead: wrapper.readBoolean() };
    }
}
