import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
export type TradeSilverSetMessageType = {
    playerSilver: number;
    otherPlayerSilver: number;
};
export class TradeSilverSetMessage implements IIncomingPacket<TradeSilverSetMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradeSilverSetMessageType {
        return {
            playerSilver: wrapper.readInt(),
            otherPlayerSilver: wrapper.readInt(),
        };
    }
}
