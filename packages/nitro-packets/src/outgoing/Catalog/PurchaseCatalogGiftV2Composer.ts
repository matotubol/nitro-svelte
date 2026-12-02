import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type PurchaseCatalogGiftV2ComposerType = {
    requestId: string;
    offerId: number;
    extraParam: string;
    recipient: string;
    message: string;
    wrapSpriteId: number;
    box: number;
    ribbon: number;
    showSender: boolean;
};

export class PurchaseCatalogGiftV2Composer implements IOutgoingPacket<PurchaseCatalogGiftV2ComposerType> {
    public constructor(private readonly params: PurchaseCatalogGiftV2ComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.requestId,
            this.params.offerId,
            this.params.extraParam,
            this.params.recipient,
            this.params.message,
            this.params.wrapSpriteId,
            this.params.box,
            this.params.ribbon,
            this.params.showSender,
        ];
    }
}
