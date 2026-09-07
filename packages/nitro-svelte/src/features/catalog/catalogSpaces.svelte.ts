import type { ProductPreviewContent } from '@nitrodevco/nitro-renderer';
import type { CatalogOffer, CatalogPage } from './catalogOffer';

export const spaceGroups = ['wallpaper', 'floor', 'landscape'] as const;
export type SpaceGroup = (typeof spaceGroups)[number];

export function spaceGroup(offer: CatalogOffer): SpaceGroup | undefined {
    const name = offer.product.furnitureData?.className;
    return spaceGroups.find(group => group === name);
}

/** SpacesNewCatalogWidget retains one surface choice per tab, in offer order. */
export class CatalogSpaces {
    group = $state<SpaceGroup>('wallpaper');
    selected = $state.raw<Partial<Record<SpaceGroup, CatalogOffer>>>({});

    constructor(public readonly page: CatalogPage) {
        for (const offer of page.offers) {
            const group = spaceGroup(offer);
            if (group && !this.selected[group]) this.selected[group] = offer;
        }
        this.group = spaceGroups.find(group => this.selected[group]) ?? 'wallpaper';
    }

    select(offer: CatalogOffer): void {
        const group = spaceGroup(offer);
        if (!group || !this.page.offers.includes(offer)) return;
        this.group = group;
        this.selected = { ...this.selected, [group]: offer };
    }

    preview(windowClassId?: number): ProductPreviewContent {
        return {
            kind: 'surface',
            floor: this.selected.floor?.product.extraParam ?? '101',
            wall: this.selected.wallpaper?.product.extraParam ?? '101',
            landscape: this.selected.landscape?.product.extraParam ?? '1.1',
            windowClassId,
        };
    }
}
