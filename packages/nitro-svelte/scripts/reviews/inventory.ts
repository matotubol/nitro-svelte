import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import {
    loadConfig,
    loadLocalization,
    initEngine,
    loadAvatarAssets,
    loadFurnitureData,
} from '../../src/runtime/boot/loaders';
import { boot } from '../../src/runtime/boot/boot.svelte';
import Review from './InventoryReview.svelte';
const target = document.getElementById('root');
if (target) {
    await loadConfig();
    await Promise.all([loadLocalization(), loadFurnitureData()]);
    await initEngine(1, 1, 1);
    boot.isAvatarReady = await loadAvatarAssets();
    boot.phase = 'connecting';
    mountReview(Review, { target });
}
