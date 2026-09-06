import '../../src/index.css';
import { mount } from 'svelte';
import Review from './ToolbarReview.svelte';
const target = document.getElementById('root');
if (target) mount(Review, { target });
