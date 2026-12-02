import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type TeleporterArrivalMessageType = {
    roomId: number;
    itemId: number;
    avatarId: number;
    visit: string;
};

export class TeleporterArrivalMessage implements IIncomingPacket<TeleporterArrivalMessageType> {
    public parse(wrapper: IMessageDataWrapper): TeleporterArrivalMessageType {
        const packet: TeleporterArrivalMessageType = {
            roomId: wrapper.readInt(),
            itemId: wrapper.readInt(),
            avatarId: wrapper.readInt(),
            visit: wrapper.readString(),
        };

        return packet;
    }
}
