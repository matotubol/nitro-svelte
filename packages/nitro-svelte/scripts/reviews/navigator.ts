import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import Review from './NavigatorReview.svelte';
mountReview(Review, { target: document.getElementById('root')! });
