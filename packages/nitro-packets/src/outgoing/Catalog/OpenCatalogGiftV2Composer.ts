import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type OpenCatalogGiftV2ComposerType = {
    requestId: string;
    wrapperId: number;
};

export class OpenCatalogGiftV2Composer implements IOutgoingPacket<OpenCatalogGiftV2ComposerType> {
    public constructor(private readonly params: OpenCatalogGiftV2ComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.requestId, this.params.wrapperId];
    }
}
