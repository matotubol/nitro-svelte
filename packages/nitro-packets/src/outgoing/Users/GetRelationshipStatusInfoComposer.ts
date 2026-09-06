import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type GetRelationshipStatusInfoComposerType = { userId: number };
export class GetRelationshipStatusInfoComposer implements IOutgoingPacket<GetRelationshipStatusInfoComposerType> {
    public constructor(private params: GetRelationshipStatusInfoComposerType) {}
    public compose(): number[] {
        return [this.params.userId];
    }
}
