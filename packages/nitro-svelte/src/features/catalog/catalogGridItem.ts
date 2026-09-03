import type { CatalogOffer } from './catalogOffer';
import { catalogOfferPrices } from './catalogPrice';

/*
 * Native geometry from `gridItem` and the single/multi-price grid item XML layouts: the
 * cell grows downwards as an offer gains price lines, and the artwork box never moves.
 * Pixel values rather than a flex rule because the artwork is 36px of pixel art that
 * must land on whole pixels.
 */
export type CatalogGridItemTemplate = {
    readonly width: number;
    readonly height: number;
    /** the selection frame stops short of the last price line on a single-price cell */
    readonly highlightHeight: number;
    readonly artworkLeft: number;
    readonly artworkTop: number;
    readonly artworkSize: number;
};

const NO_PRICE: CatalogGridItemTemplate = {
    width: 36,
    height: 36,
    highlightHeight: 36,
    artworkLeft: 0,
    artworkTop: 0,
    artworkSize: 36,
};

const SINGLE_PRICE: CatalogGridItemTemplate = {
    width: 53,
    height: 74,
    highlightHeight: 62,
    artworkLeft: 8,
    artworkTop: 2,
    artworkSize: 36,
};

const COMBINED_PRICE: CatalogGridItemTemplate = {
    ...SINGLE_PRICE,
    highlightHeight: 74,
};

const MULTIPLE_PRICE: CatalogGridItemTemplate = {
    ...SINGLE_PRICE,
    height: 86,
    highlightHeight: 86,
};

/** `ItemGridCatalogWidget` keeps the XML's horizontal spacing and resets the vertical. */
export const CATALOG_GRID_GAP = 3;

/** The first price line clears the artwork; each further line stacks 15px under it. */
export const CATALOG_GRID_PRICE_TOP = 36;
export const CATALOG_GRID_PRICE_LINE_HEIGHT = 15;

export const catalogGridItemTemplate = (
    offer: CatalogOffer,
): CatalogGridItemTemplate => {
    const priceCount = catalogOfferPrices(offer).length;

    if (priceCount === 0) return NO_PRICE;

    if (priceCount === 2) return COMBINED_PRICE;

    if (priceCount > 2) return MULTIPLE_PRICE;

    return SINGLE_PRICE;
};

/** One cell size for the whole page, so the grid stays a grid across mixed pricing. */
export const catalogGridCellSize = (
    offers: readonly CatalogOffer[],
): { width: number; height: number } =>
    offers.reduce(
        (size, offer) => {
            const template = catalogGridItemTemplate(offer);

            return {
                width: Math.max(size.width, template.width),
                height: Math.max(size.height, template.height),
            };
        },
        { width: NO_PRICE.width, height: NO_PRICE.height },
    );
