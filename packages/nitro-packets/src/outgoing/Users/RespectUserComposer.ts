import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type RespectUserComposerType = { playerId: number };

export class RespectUserComposer implements IOutgoingPacket<RespectUserComposerType> {
    constructor(private params: RespectUserComposerType) {}

    compose(): (number | string | boolean)[] {
        const { playerId } = this.params;
        if (!Number.isInteger(playerId) || playerId <= 0 || playerId > 0x7fffffff)
            throw new RangeError('Respect target must be a positive int32 player ID');
        return [this.params.playerId];
    }
}
