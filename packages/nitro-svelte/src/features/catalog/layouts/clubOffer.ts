import { ClubLevelEnum, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import type { CatalogOffer } from '../catalogOffer';

export function isClubOffer(offer: CatalogOffer): boolean {
    const product = offer.product;
    return (
        offer.products.length === 1 &&
        product.productType === FurnitureTypeEnum.HabboClub &&
        product.classId === ClubLevelEnum.Vip &&
        product.productCount > 0 &&
        !product.extraParam &&
        !offer.isSoldOut
    );
}

export function clubDuration(months: number): string {
    return months === 1
        ? i18n.t('catalog.hc.duration.one', '1 month')
        : i18n.t('catalog.hc.duration.months', '%months% months', {
              months: String(months),
          });
}
