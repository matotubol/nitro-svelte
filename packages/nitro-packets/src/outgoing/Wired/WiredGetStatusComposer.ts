import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredGetStatusComposerType = object;

export class WiredGetStatusComposer implements IOutgoingPacket<WiredGetStatusComposerType> {
    public constructor(private params: WiredGetStatusComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
