import '../../src/index.css';
import '../../src/features/room/chat/chatBubbleStyles.css';
import { mount } from 'svelte';
import Review from './ChatFlowReview.svelte';
const target = document.getElementById('root');
if (target) mount(Review, { target });
