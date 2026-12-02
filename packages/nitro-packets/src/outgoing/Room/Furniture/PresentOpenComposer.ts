import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type PresentOpenComposerType = { objectId: number };

export class PresentOpenComposer implements IOutgoingPacket<PresentOpenComposerType> {
    public constructor(private readonly params: PresentOpenComposerType) {}

    public compose(): number[] {
        return [this.params.objectId];
    }
}
