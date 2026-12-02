import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ThrowDiceComposerType = {
    objectId: number;
};

export class ThrowDiceComposer implements IOutgoingPacket<ThrowDiceComposerType> {
    public constructor(private params: ThrowDiceComposerType) {}

    public compose(): number[] {
        return [this.params.objectId];
    }
}
