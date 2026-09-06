import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type BindClothingComposerType = { objectId: number };

/** Purchasable clothing redemption: one floor room object ID (header 455). */
export class BindClothingComposer implements IOutgoingPacket<BindClothingComposerType> {
    constructor(private params: BindClothingComposerType) {}
    compose(): number[] {
        return [this.params.objectId];
    }
}
