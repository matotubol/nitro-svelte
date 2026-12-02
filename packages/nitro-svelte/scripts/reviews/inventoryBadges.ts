import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import Review from './InventoryBadgesReview.svelte';
mountReview(Review, { target: document.getElementById('root')! });
