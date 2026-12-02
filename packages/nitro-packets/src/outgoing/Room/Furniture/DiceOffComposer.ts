import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type DiceOffComposerType = {
    objectId: number;
};

export class DiceOffComposer implements IOutgoingPacket<DiceOffComposerType> {
    public constructor(private params: DiceOffComposerType) {}

    public compose(): number[] {
        return [this.params.objectId];
    }
}
