import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredDeleteVariableComposerType = {
    name: string;
};

export class WiredDeleteVariableComposer implements IOutgoingPacket<WiredDeleteVariableComposerType> {
    public constructor(private params: WiredDeleteVariableComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.name];
    }
}
