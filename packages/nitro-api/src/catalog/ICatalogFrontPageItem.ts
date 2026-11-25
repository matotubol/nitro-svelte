import type { CatalogFrontPageItemType } from './CatalogFrontPageItemType';

export type ICatalogFrontPageItem = {
    position: number;
    itemName: string;
    itemPromoImage: string;
    expiresInSeconds: number;
} & (
    | {
          type: CatalogFrontPageItemType.Page | CatalogFrontPageItemType.Iap;
          value: string;
      }
    | { type: CatalogFrontPageItemType.ProductOffer; value: number }
);
