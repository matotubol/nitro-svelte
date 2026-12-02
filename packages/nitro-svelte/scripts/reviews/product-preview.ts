import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import {
    loadConfig,
    initEngine,
    loadFurnitureData,
    loadAvatarAssets,
} from '../../src/runtime/boot/loaders';
import { boot } from '../../src/runtime/boot/boot.svelte';

const target = document.getElementById('root')!;
try {
    await loadConfig();
    await initEngine(1, 1, 1);
    await Promise.all([
        loadFurnitureData(),
        loadAvatarAssets().then(ready => {
            boot.isAvatarReady = ready;
        }),
    ]);
    boot.phase = 'connecting';
    target.textContent = '';
    const { default: Review } = await (location.pathname.includes('catalog-spaces')
        ? import('./CatalogSpacesReview.svelte')
        : location.pathname.includes('inventory-preview')
          ? import('./InventoryPreviewReview.svelte')
          : import('./ProductPreviewReview.svelte'));
    mountReview(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
