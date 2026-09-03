import {
    IOutgoingPacket,
    WiredValueType,
    WiredVariableScope,
} from '@nitrodevco/nitro-api';

export type WiredDefineVariableComposerType = {
    name: string;
    displayName: string;
    scope: WiredVariableScope;
    valueType: WiredValueType;
    /** Whether values of this name survive the room unloading. */
    persistent: boolean;
    /** What the name holds before anything writes it, or empty for none. */
    defaultJson: string;
};

export class WiredDefineVariableComposer implements IOutgoingPacket<WiredDefineVariableComposerType> {
    public constructor(private params: WiredDefineVariableComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.name,
            this.params.displayName,
            this.params.scope,
            this.params.valueType,
            this.params.persistent,
            this.params.defaultJson,
        ];
    }
}
