import type { INavigatorFlatCategory } from '@nitrodevco/nitro-packets';
import { GetFlatCategoryLocalizationKey } from '@nitrodevco/nitro-packets';

import { i18n } from '#base/runtime/localization/i18n.state.svelte';

/** A room category the creator and the settings form can file a room under. */
export type NavigatorCategory = {
    id: number;
    name: string;
    /** pre-resolved at the seam: the wire's global key is only meaningful with the raw name */
    localizationKey: string;
};

/** The seam: called by the handler, never by a view. Hidden categories never reach state. */
export const toNavigatorCategories = (
    nodes: INavigatorFlatCategory[],
): NavigatorCategory[] =>
    nodes
        .filter(node => node.visible)
        .map(node => ({
            id: node.id,
            name: node.name,
            localizationKey: GetFlatCategoryLocalizationKey(node),
        }));

export const navigatorCategoryLabel = (category: NavigatorCategory): string =>
    category.localizationKey.length
        ? i18n.t(category.localizationKey, category.name)
        : category.name;
