import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import {
    loadConfig,
    initEngine,
    loadAvatarAssets,
} from '../../src/runtime/boot/loaders';
import { boot } from '../../src/runtime/boot/boot.svelte';
import Review from './AvatarEditorReview.svelte';
const target = document.getElementById('root')!;
try {
    await loadConfig();
    await initEngine(1, 1, 1);
    boot.isAvatarReady = await loadAvatarAssets();
    target.textContent = '';
    mountReview(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
