import type { Component } from 'svelte';

import type {
    FeatureWindowName,
    WindowName,
} from '#base/runtime/windows/windows.state.svelte';

/*
 * Lazy feature registry: each entry is a dynamic import and therefore its own chunk.
 * Feature names double as window names in windows.visible — FeatureWindowName is the
 * single inventory, and `satisfies` fails compilation the moment the two drift.
 * See CONTRIBUTION.md "A feature's shape" for the folder layout each one needs.
 */
export const FEATURES = {
    achievements: () => import('#base/features/achievements'),
    roomSettings: () => import('#base/features/navigator/RoomSettingsView.svelte'),
    clothing: () => import('#base/features/clothing'),
    avatarEditor: () => import('#base/features/avatarEditor'),
    catalog: () => import('#base/features/catalog'),
    forums: () => import('#base/features/forums'),
    groups: () => import('#base/features/groups/GroupsView.svelte'),
    profile: () => import('#base/features/user/profile/ProfileView.svelte'),
    hcCenter: () => import('#base/features/user/HabboClubCenterView.svelte'),
    inventory: () => import('./InventoryFeature.svelte'),
    navigator: () => import('#base/features/navigator'),
    wired: () => import('#base/features/wired'),
} satisfies Record<FeatureWindowName, () => Promise<{ default: Component }>>;

export type FeatureName = FeatureWindowName;

/** Splits FeatureHost-mounted windows from self-mounted panels in windows.visible. */
export const isFeatureName = (name: WindowName): name is FeatureName =>
    name in FEATURES;

const cache = new Map<FeatureName, Promise<Component>>();

export const loadFeature = (name: FeatureName): Promise<Component> => {
    let pending = cache.get(name);

    if (!pending) {
        pending = FEATURES[name]().then(module => module.default);

        // never hold a rejected promise: the next open re-enters the import
        pending.catch(() => cache.delete(name));

        cache.set(name, pending);
    }

    return pending;
};
