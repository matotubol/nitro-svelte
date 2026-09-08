import '../../src/index.css';
import { mount } from 'svelte';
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
    mount(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
