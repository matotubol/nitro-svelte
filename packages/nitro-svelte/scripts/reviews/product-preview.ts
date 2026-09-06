import '../../src/index.css';
import { mount } from 'svelte';
import {
    loadConfig,
    initEngine,
    loadFurnitureData,
    loadAvatarAssets,
} from '../../src/core/boot/loaders';
import { boot } from '../../src/core/boot/boot.svelte';
import Review from './ProductPreviewReview.svelte';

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
    mount(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
