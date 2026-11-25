import type { CatalogOffer } from '../catalogOffer';

export interface OfferVariant {
    offer: CatalogOffer;
    color?: number;
    order: number;
}

export interface OfferFamily {
    first: CatalogOffer;
    variants: OfferVariant[];
}

const metals = { g: 0xffcc00, s: 0xcccccc, b: 0xcc6600 } as const;

function trophyVariant(offer: CatalogOffer) {
    const match = /^(.*)_([gsb])$/.exec(offer.localizationId);
    const metal = match?.[2];
    if (
        !match ||
        offer.localizationId.includes('prizetrophy_2011_') ||
        (metal !== 'g' && metal !== 's' && metal !== 'b')
    ) {
        return { family: offer.localizationId, order: 0 };
    }
    return { family: match[1], order: 'gsb'.indexOf(metal), color: metals[metal] };
}

function furnitureVariant(offer: CatalogOffer) {
    const data = offer.product.furnitureData;
    if (!data?.hasIndexedColor) return undefined;
    const family = data.fullName.split('*')[0];
    return {
        family,
        order: data.colorIndex,
        color: data.colors.findLast(color => color !== 0xffffff) ?? 0xffffff,
    };
}

/** All choices point to actual offers, including sparse colour indices and missing metals. */
export function offerFamilies(
    offers: readonly CatalogOffer[],
    kind: 'trophies' | 'furniture',
): OfferFamily[] {
    const groups = new Map<string | number, OfferFamily>();
    for (const offer of offers) {
        const variant =
            kind === 'trophies' ? trophyVariant(offer) : furnitureVariant(offer);
        const key = variant?.family ?? offer.offerId;
        const group = groups.get(key) ?? { first: offer, variants: [] };
        if (!groups.has(key)) groups.set(key, group);
        const choice = {
            offer,
            order: variant?.order ?? 0,
            color: variant && 'color' in variant ? variant.color : undefined,
        };
        group.variants.push(choice);
        if (
            kind === 'furniture' &&
            variant?.family.startsWith('bc_') &&
            (choice.color === 0xffffff || choice.color === 0xfffffe)
        )
            group.first = offer;
    }
    for (const group of groups.values()) {
        group.variants.sort((a, b) => a.order - b.order);
        if (kind === 'trophies') group.first = group.variants[0].offer;
    }
    return [...groups.values()];
}
