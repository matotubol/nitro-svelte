import type { Component } from 'svelte';

import type {
    FeatureWindowName,
    OverlayWindowName,
    WindowName,
} from '#base/core/windows.state.svelte';

/*
 * Lazy feature registry: each entry is a dynamic import and therefore its own chunk.
 * Feature names double as window names in windows.visible — FeatureWindowName is the
 * single inventory, and `satisfies` fails compilation the moment the two drift.
 * See CLAUDE.md "Feature modules" for the folder layout each one needs.
 */
export const FEATURES = {
    catalog: () => import('./catalog'),
    inventory: () => import('./inventory'),
    navigator: () => import('./navigator'),
} satisfies Record<FeatureWindowName, () => Promise<{ default: Component }>>;

/*
 * The same lazy contract for a window that is a band over the canvas rather than a
 * floating panel: MainView mounts it in #ui-container and the feature draws its own
 * chrome, so it is deliberately absent from FEATURES and FeatureHost never sees it. The
 * split is the mounting chrome, not the loading.
 */
export const OVERLAY_FEATURES = {
    wired: () => import('./wired'),
} satisfies Record<OverlayWindowName, () => Promise<{ default: Component }>>;

export type FeatureName = FeatureWindowName;

/** Splits FeatureHost-mounted windows from docked and self-mounted ones in windows.visible. */
export const isFeatureName = (name: WindowName): name is FeatureName =>
    name in FEATURES;

const cache = new Map<FeatureName | OverlayWindowName, Promise<Component>>();

const load = (
    name: FeatureName | OverlayWindowName,
    importer: () => Promise<{ default: Component }>,
): Promise<Component> => {
    let pending = cache.get(name);

    if (!pending) {
        pending = importer().then(module => module.default);

        // never hold a rejected promise: the next open re-enters the import
        pending.catch(() => cache.delete(name));

        cache.set(name, pending);
    }

    return pending;
};

export const loadFeature = (name: FeatureName): Promise<Component> =>
    load(name, FEATURES[name]);

export const loadOverlayFeature = (name: OverlayWindowName): Promise<Component> =>
    load(name, OVERLAY_FEATURES[name]);
