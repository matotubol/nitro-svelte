import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import { loadConfig, loadLocalization } from '../../src/runtime/boot/loaders';
import Review from './CatalogReview.svelte';

const target = document.getElementById('root')!;
try {
    await loadConfig();
    await loadLocalization();
    mountReview(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
