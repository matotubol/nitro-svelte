import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type TeleporterReadyComposerType = {
    visit: string;
};

export class TeleporterReadyComposer implements IOutgoingPacket<TeleporterReadyComposerType> {
    public constructor(private params: TeleporterReadyComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.visit];
    }
}
