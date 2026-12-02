import {
    WalletCurrencyType,
    type IIncomingPacket,
    type IMessageDataWrapper,
    type RespectRefillQuote,
} from '@nitrodevco/nitro-api';

export type RespectStateMessageType = RespectRefillQuote & {
    requestId: string;
    status: number;
    day: number;
    secondsToReset: number;
    received: number;
    remaining: number;
    canRefill: boolean;
    unlimited: boolean;
    revision: number;
};
export class RespectStateMessage implements IIncomingPacket<RespectStateMessageType> {
    parse(wrapper: IMessageDataWrapper): RespectStateMessageType {
        const state = {
            requestId: wrapper.readString(),
            status: wrapper.readInt(),
            day: wrapper.readInt(),
            secondsToReset: wrapper.readInt(),
            received: wrapper.readInt(),
            remaining: wrapper.readInt(),
            canRefill: wrapper.readBoolean(),
            unlimited: wrapper.readBoolean(),
            refillPrice: wrapper.readInt(),
            revision: wrapper.readLong(),
        };
        // Earlier hotels end the packet at the revision and only sell the three-respect ducket refill.
        const terms = wrapper.bytesAvailable
            ? {
                  dailyRespects: wrapper.readInt(),
                  currencyType: wrapper.readInt(),
                  activityPointType: wrapper.readInt(),
              }
            : {
                  dailyRespects: 3,
                  currencyType: WalletCurrencyType.ActivityPoints,
                  activityPointType: 0,
              };
        if (
            state.day < 0 ||
            state.secondsToReset < 1 ||
            state.secondsToReset > 86400 ||
            state.remaining < 0 ||
            state.received < 0 ||
            state.refillPrice < 0 ||
            !Number.isSafeInteger(state.revision) ||
            state.revision < 0 ||
            terms.dailyRespects < 1 ||
            terms.dailyRespects > Math.floor(0x7fffffff / 2) ||
            terms.currencyType < WalletCurrencyType.Credits ||
            terms.currencyType > WalletCurrencyType.ActivityPoints ||
            (terms.currencyType === WalletCurrencyType.ActivityPoints
                ? terms.activityPointType < 0
                : terms.activityPointType !== -1) ||
            wrapper.bytesAvailable
        )
            throw new RangeError('Invalid respect state');
        return { ...state, ...terms };
    }
}
