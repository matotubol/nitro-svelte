import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import {
    loadConfig,
    loadLocalization,
    initEngine,
    loadAvatarAssets,
} from '../../src/runtime/boot/loaders';
import { boot } from '../../src/runtime/boot/boot.svelte';
import Review from './ToolbarReview.svelte';
const target = document.getElementById('root');
if (target) {
    mountReview(Review, { target });
    // Exercise the real cached face renderer without opening a socket session.
    try {
        await loadConfig();
        await loadLocalization();
        await initEngine(1, 1, 1);
        boot.isAvatarReady = await loadAvatarAssets();
    } catch (error) {
        console.error('Toolbar review avatar initialization failed', error);
    }
}
