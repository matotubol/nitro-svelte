import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type GetHotLooksComposerType = { count: number };
export class GetHotLooksComposer implements IOutgoingPacket<GetHotLooksComposerType> {
    constructor(private params: GetHotLooksComposerType) {}
    compose(): (number | string | boolean)[] {
        return [this.params.count];
    }
}
