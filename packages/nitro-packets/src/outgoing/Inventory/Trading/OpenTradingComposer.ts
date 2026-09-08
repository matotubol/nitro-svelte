import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type OpenTradingComposerType = { roomObjectId: number };

export class OpenTradingComposer implements IOutgoingPacket<OpenTradingComposerType> {
    public constructor(private params: OpenTradingComposerType) {}

    public compose(): (number | string | boolean)[] {
        const { roomObjectId } = this.params;
        if (
            !Number.isInteger(roomObjectId) ||
            roomObjectId < 0 ||
            roomObjectId > 0x7fffffff
        )
            throw new RangeError(
                'Trading target must be a non-negative int32 room object ID',
            );
        return [roomObjectId];
    }
}
