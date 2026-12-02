import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export interface PlacePetComposerType {
    petId: number;
    x: number;
    y: number;
}
export class PlacePetComposer implements IOutgoingPacket<PlacePetComposerType> {
    constructor(private readonly params: PlacePetComposerType) {}
    compose(): number[] {
        return [this.params.petId, this.params.x, this.params.y];
    }
}
