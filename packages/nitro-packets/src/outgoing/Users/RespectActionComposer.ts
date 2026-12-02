import {
    RespectAction,
    type IOutgoingPacket,
    type RespectRefillQuote,
} from '@nitrodevco/nitro-api';

export type RespectActionComposerType = {
    action: RespectAction;
    targetId: number;
    day: number;
    requestId: string;
    quote?: RespectRefillQuote;
};
export class RespectActionComposer implements IOutgoingPacket<RespectActionComposerType> {
    constructor(private readonly params: RespectActionComposerType) {}
    compose(): (number | string | boolean)[] {
        const fields = [
            this.params.action,
            this.params.targetId,
            this.params.day,
            this.params.requestId,
        ];
        const quote = this.params.quote;
        if (this.params.action === RespectAction.Refill && quote)
            fields.push(
                quote.dailyRespects,
                quote.currencyType,
                quote.activityPointType,
                quote.refillPrice,
            );
        return fields;
    }
}
