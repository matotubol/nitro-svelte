import { isTradeIdentifier } from '@nitrodevco/nitro-api';
import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type OpenTradingComposerType = {
    readonly roomId: number;
    readonly roomObjectId: number;
    readonly peerId: number;
    readonly requestId: string;
};

export class OpenTradingComposer implements IOutgoingPacket<OpenTradingComposerType> {
    constructor(private readonly params: OpenTradingComposerType) {}

    compose(): (number | string)[] {
        const { roomId, roomObjectId, peerId, requestId } = this.params;
        if (
            !Number.isInteger(roomId) ||
            roomId <= 0 ||
            roomId > 0x7fffffff ||
            !Number.isInteger(roomObjectId) ||
            roomObjectId < 0 ||
            roomObjectId > 0x7fffffff ||
            !Number.isInteger(peerId) ||
            peerId <= 0 ||
            peerId > 0x7fffffff ||
            !isTradeIdentifier(requestId)
        )
            throw new RangeError('Invalid trade opening request');
        return [roomId, roomObjectId, peerId, requestId];
    }
}
