import type { Component } from 'svelte';

import type { FeatureWindowName, WindowName } from '#base/core/windows.state.svelte';

/*
 * Lazy feature registry: each entry is a dynamic import and therefore its own chunk.
 * Feature names double as window names in windows.visible — FeatureWindowName is the
 * single inventory, and `satisfies` fails compilation the moment the two drift.
 * See CLAUDE.md "Feature modules" for the folder layout each one needs.
 */
export const FEATURES = {
    roomSettings: () => import('./navigator/RoomSettingsView.svelte'),
    clothing: () => import('./clothing'),
    avatarEditor: () => import('./avatarEditor'),
    catalog: () => import('./catalog'),
    inventory: () => import('./inventory'),
    navigator: () => import('./navigator'),
    wired: () => import('./wired'),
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
