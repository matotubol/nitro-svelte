import type { Component } from 'svelte';
import type { CatalogPage } from '../catalogOffer';
import { resolveCatalogLayout } from './catalogPageLayouts';

export type CatalogLayoutProps = { page: CatalogPage };
type Renderer = {
    load: () => Promise<{ default: Component<CatalogLayoutProps> }>;
    retainPreview: boolean;
};

const grid: Renderer = {
    load: () => import('./CatalogDefaultPage.svelte'),
    retainPreview: true,
};
const spaces: Renderer = {
    load: () => import('./CatalogSpacesPage.svelte'),
    retainPreview: true,
};
const history: Renderer = {
    load: () => import('./CatalogPurchaseHistory.svelte'),
    retainPreview: false,
};
const forum: Renderer = {
    load: () => import('./CatalogGuildForumPage.svelte'),
    retainPreview: false,
};
const membership: Renderer = {
    load: () => import('./CatalogClubBuyPage.svelte'),
    retainPreview: false,
};
const gifts: Renderer = {
    load: () => import('./CatalogClubGiftsPage.svelte'),
    retainPreview: false,
};
const template: Renderer = {
    load: () => import('./CatalogTemplatePage.svelte'),
    retainPreview: false,
};

export function catalogPageRenderer(code: string): Renderer | undefined {
    switch (resolveCatalogLayout(code)?.template) {
        case undefined:
            return undefined;
        case 'spaces_new':
            return spaces;
        case 'default_3x3':
        case 'default_3x3_color_grouping':
        case 'sold_ltd_items':
            return grid;
        case 'recent_purchases':
            return history;
        case 'club_buy':
        case 'vip_buy':
            return membership;
        case 'guild_forum':
            return forum;
        case 'club_gifts':
            return gifts;
        default:
            return template;
    }
}
