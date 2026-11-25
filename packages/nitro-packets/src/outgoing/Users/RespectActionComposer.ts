import type { IOutgoingPacket, RespectAction } from '@nitrodevco/nitro-api';

export type RespectActionComposerType = {
    action: RespectAction;
    targetId: number;
    day: number;
    requestId: string;
};
export class RespectActionComposer implements IOutgoingPacket<RespectActionComposerType> {
    constructor(private readonly params: RespectActionComposerType) {}
    compose(): (number | string | boolean)[] {
        return [
            this.params.action,
            this.params.targetId,
            this.params.day,
            this.params.requestId,
        ];
    }
}
