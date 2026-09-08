import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type SilverFeeComposerType = { readonly increase: boolean };
export class SilverFeeComposer implements IOutgoingPacket<SilverFeeComposerType> {
    private readonly increase: boolean;
    constructor({ increase }: SilverFeeComposerType) {
        this.increase = increase;
    }
    public compose(): boolean[] {
        return [this.increase];
    }
}
