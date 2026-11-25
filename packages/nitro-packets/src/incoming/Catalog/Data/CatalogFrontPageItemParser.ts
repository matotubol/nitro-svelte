import {
    CatalogFrontPageItemType,
    type ICatalogFrontPageItem,
    type IMessageDataWrapper,
} from '@nitrodevco/nitro-api';

export const CatalogFrontPageItemParser = (
    wrapper: IMessageDataWrapper,
): ICatalogFrontPageItem => {
    const position = wrapper.readInt();
    const itemName = wrapper.readString();
    const itemPromoImage = wrapper.readString();
    const type = wrapper.readInt();
    switch (type) {
        case CatalogFrontPageItemType.Page:
        case CatalogFrontPageItemType.Iap:
            return {
                position,
                itemName,
                itemPromoImage,
                type,
                value: wrapper.readString(),
                expiresInSeconds: wrapper.readInt(),
            };
        case CatalogFrontPageItemType.ProductOffer:
            return {
                position,
                itemName,
                itemPromoImage,
                type,
                value: wrapper.readInt(),
                expiresInSeconds: wrapper.readInt(),
            };
        default:
            throw new RangeError('Unknown catalog front-page target type ' + type);
    }
};
