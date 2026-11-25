import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type RespectStateMessageType = {
    requestId: string;
    status: number;
    day: number;
    secondsToReset: number;
    received: number;
    remaining: number;
    canRefill: boolean;
    unlimited: boolean;
    refillPrice: number;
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
        if (
            state.day < 0 ||
            state.secondsToReset < 1 ||
            state.secondsToReset > 86400 ||
            state.remaining < 0 ||
            state.received < 0 ||
            state.refillPrice < 0 ||
            !Number.isSafeInteger(state.revision) ||
            state.revision < 0
        )
            throw new RangeError('Invalid respect state');
        return state;
    }
}
