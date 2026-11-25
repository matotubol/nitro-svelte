import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type PurchaseFromCatalogV2ComposerType = {
    requestId: string;
    offerId: number;
    extraParam: string;
    quantity: number;
};

export class PurchaseFromCatalogV2Composer implements IOutgoingPacket<PurchaseFromCatalogV2ComposerType> {
    public constructor(private readonly params: PurchaseFromCatalogV2ComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.requestId,
            this.params.offerId,
            this.params.extraParam,
            this.params.quantity,
        ];
    }
}
