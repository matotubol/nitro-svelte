import '../../src/index.css';
import '../../src/features/room/chat/chatBubbleStyles.css';
import { mountReview } from './mountReview.svelte';
import Review from './ChatFlowReview.svelte';
const target = document.getElementById('root');
if (target) mountReview(Review, { target });
