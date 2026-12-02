import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import {
    loadConfig,
    initEngine,
    loadAvatarAssets,
    loadFurnitureData,
} from '../../src/runtime/boot/loaders';
import { boot } from '../../src/runtime/boot/boot.svelte';
import Review from './InfostandReview.svelte';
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
    target.textContent = '';
    mountReview(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
