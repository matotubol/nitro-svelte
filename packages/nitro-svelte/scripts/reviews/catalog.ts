import '../../src/index.css';
import { mount } from 'svelte';
import { loadConfig } from '../../src/runtime/boot/loaders';
import Review from './CatalogReview.svelte';

const target = document.getElementById('root')!;
try {
    await loadConfig();
    mount(Review, { target });
} catch (error) {
    target.textContent = String(error);
}
