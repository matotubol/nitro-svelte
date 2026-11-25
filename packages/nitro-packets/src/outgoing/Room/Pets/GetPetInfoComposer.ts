import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetPetInfoComposerType = {
    /** The pet's web ID from its room unit. */
    petId: number;
};

export class GetPetInfoComposer implements IOutgoingPacket<GetPetInfoComposerType> {
    public constructor(private params: GetPetInfoComposerType) {}

    public compose(): [number] {
        return [this.params.petId];
    }
}
