import { describe, expect, it } from 'vitest';
import { CatalogSpaces } from '../catalogSpaces.svelte';
import type { CatalogOffer, CatalogPage } from '../catalogOffer';

const offer = (className: string, extraParam: string) =>
    ({ product: { furnitureData: { className }, extraParam } }) as CatalogOffer;
const page = (offers: CatalogOffer[]): CatalogPage => ({
    offers,
    pageId: 1,
    layoutCode: 'spaces_new',
    imageDatas: [],
    textDatas: [],
    frontPageItems: [],
    acceptSeasonCurrencyAsCredits: false,
});

describe('catalog room surfaces', () => {
    it('retains independent selections and passes exact surface variants', () => {
        const wall = offer('wallpaper', '201');
        const floor = offer('floor', '301');
        const view = offer('landscape', '7.12');
        const otherFloor = offer('floor', '110');
        const spaces = new CatalogSpaces(page([wall, floor, view, otherFloor]));
        spaces.select(otherFloor);
        spaces.select(view);
        expect(spaces.selected.floor).toBe(otherFloor);
        expect(spaces.preview(42)).toEqual({
            kind: 'surface',
            floor: '110',
            wall: '201',
            landscape: '7.12',
            windowClassId: 42,
        });
    });
    it('supports partial pages and rejects offers from an old page', () => {
        const floor = offer('floor', '301');
        const spaces = new CatalogSpaces(page([floor]));
        spaces.select(offer('floor', '999'));
        expect(spaces.group).toBe('floor');
        expect(spaces.preview()).toMatchObject({
            floor: '301',
            wall: '101',
            landscape: '1.1',
        });
        expect(new CatalogSpaces(page([])).selected).toEqual({});
    });
});
