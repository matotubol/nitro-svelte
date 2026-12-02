import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import { config } from '../../src/runtime/config/config.state.svelte';
import Review from './LandingReview.svelte';

const response = await fetch('/config/nitro-config.json');
if (!response.ok)
    throw new Error(`Unable to load reception config (${response.status})`);
const defaults: unknown = await response.json();
if (typeof defaults !== 'object' || defaults === null || Array.isArray(defaults))
    throw new Error('Invalid reception config');
config.set({ ...defaults });
mountReview(Review, { target: document.getElementById('root')! });
