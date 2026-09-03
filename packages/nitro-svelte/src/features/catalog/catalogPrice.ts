import {
    ACTIVITY_POINT_TYPE_DIAMONDS,
    ACTIVITY_POINT_TYPE_DUCKETS,
    wallet,
} from '#base/core/user/wallet.state.svelte';

import type { CatalogOffer } from './catalogOffer';

/*
 * Which purse a price is paid from. Activity points carry their type because a hotel
 * invents its own; duckets and diamonds are merely the two the client has artwork for.
 * Split from the amount so a refusal ("not enough diamonds") can name a currency
 * without inventing a price it never quoted.
 */
export type CatalogCurrency =
    | { readonly kind: 'credits' }
    | { readonly kind: 'silver' }
    | { readonly kind: 'activityPoints'; readonly activityPointType: number };

/** An offer can be priced in several currencies at once, so a price is a list. */
export type CatalogPriceEntry = {
    readonly currency: CatalogCurrency;
    readonly amount: number;
};

export const catalogOfferPrices = (
    offer: CatalogOffer,
    quantity = 1,
): CatalogPriceEntry[] => {
    const multiplier = Math.max(1, quantity);
    const prices: CatalogPriceEntry[] = [];

    if (offer.priceInCredits > 0)
        prices.push({
            currency: { kind: 'credits' },
            amount: offer.priceInCredits * multiplier,
        });

    if (offer.priceInActivityPoints > 0)
        prices.push({
            currency: {
                kind: 'activityPoints',
                activityPointType: offer.activityPointType,
            },
            amount: offer.priceInActivityPoints * multiplier,
        });

    if (offer.priceInSilver > 0)
        prices.push({
            currency: { kind: 'silver' },
            amount: offer.priceInSilver * multiplier,
        });

    return prices;
};

/** One currency appears at most once in a price list, so this is a real `{#each}` key. */
export const catalogCurrencyKey = (currency: CatalogCurrency): string =>
    currency.kind === 'activityPoints'
        ? `${currency.kind}-${currency.activityPointType}`
        : currency.kind;

export const catalogCurrencyIcon = (
    currency: CatalogCurrency,
    size: 'small' | 'big' = 'small',
): string => {
    if (currency.kind === 'credits') return `icon-credit-${size}`;

    if (currency.kind === 'silver') return `icon-silver-${size}`;

    if (currency.activityPointType === ACTIVITY_POINT_TYPE_DUCKETS)
        return `icon-ducket-${size}`;

    if (currency.activityPointType === ACTIVITY_POINT_TYPE_DIAMONDS)
        return `icon-diamond-${size}`;

    return `icon-loyalty-${size}`;
};

/** The pre-flight check: the server refuses too, but not before the confirmation opens. */
export const catalogCurrencyBalance = (currency: CatalogCurrency): number => {
    if (currency.kind === 'credits') return wallet.credits;

    if (currency.kind === 'silver') return wallet.silver;

    return wallet.activityPointsOf(currency.activityPointType);
};
