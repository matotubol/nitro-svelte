import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredGetVariablesComposerType = object;

export class WiredGetVariablesComposer implements IOutgoingPacket<WiredGetVariablesComposerType> {
    public constructor(private params: WiredGetVariablesComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
