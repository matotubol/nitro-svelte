import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export interface PlaceBotComposerType {
    botId: number;
    x: number;
    y: number;
}
export class PlaceBotComposer implements IOutgoingPacket<PlaceBotComposerType> {
    constructor(private readonly params: PlaceBotComposerType) {}
    compose(): number[] {
        return [this.params.botId, this.params.x, this.params.y];
    }
}
