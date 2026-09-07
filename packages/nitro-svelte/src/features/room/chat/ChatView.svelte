<script lang="ts">
    import { room } from '#base/core/room/room.state.svelte';

    import './chatBubbleStyles.css';
    import { chatHandler } from './chat.handler.svelte';
    import ChatBubbleLayer from './components/ChatBubbleLayer.svelte';
    import ChatHistoryView from './components/ChatHistoryView.svelte';

    // Called here, not in a background module, so the packet bridge has exactly the
    // feature's lifetime.
    chatHandler();
</script>

<!-- One widget lifetime per room visit: phase leaves and re-enters isInRoom inside a
     single packet handler, so the stage is the identity that changes. -->
{#key room.stage}
    {#if room.isInRoom}
        <ChatBubbleLayer />
        <ChatHistoryView />
    {/if}
{/key}
