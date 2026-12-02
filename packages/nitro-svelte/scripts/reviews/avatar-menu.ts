import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import {
    loadConfig,
    initEngine,
    loadAvatarAssets,
    loadLocalization,
} from '../../src/runtime/boot/loaders';
import { boot } from '../../src/runtime/boot/boot.svelte';
import Review from './AvatarMenuReview.svelte';

const target = document.getElementById('root')!;
try {
    await loadConfig();
    await initEngine(window.innerWidth, window.innerHeight, 1);
    const [ready] = await Promise.all([loadAvatarAssets(), loadLocalization()]);
    boot.isAvatarReady = ready;
    target.textContent = '';
    mountReview(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
