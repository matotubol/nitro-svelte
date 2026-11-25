import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type NotificationDialogMessageType = {
    type: string;
    parameters: Record<string, string>;
};

export class NotificationDialogMessage implements IIncomingPacket<NotificationDialogMessageType> {
    parse(wrapper: IMessageDataWrapper): NotificationDialogMessageType {
        const type = wrapper.readString();
        const count = wrapper.readInt();
        if (count < 0) throw new RangeError('Negative notification parameter count');
        const parameters: Record<string, string> = Object.create(null);
        for (let i = 0; i < count; i++) {
            const key = wrapper.readString();
            parameters[key] = wrapper.readString();
        }
        if (wrapper.bytesAvailable) throw new RangeError('Trailing notification data');
        return { type, parameters };
    }
}
