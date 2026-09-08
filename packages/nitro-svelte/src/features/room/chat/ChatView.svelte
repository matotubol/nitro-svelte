<script lang="ts">
    import { room } from '#base/features/room/room.state.svelte';

    import './chatBubbleStyles.css';
    import { registerRoomChatHandlers } from '../handlers/register.svelte';
    import ChatBubbleLayer from './components/ChatBubbleLayer.svelte';
    import ChatHistoryView from './components/ChatHistoryView.svelte';

    // Called here, not in a background module, so the packet bridge has exactly the
    // feature's lifetime.
    registerRoomChatHandlers();
</script>

<!-- One widget lifetime per room visit: phase leaves and re-enters isInRoom inside a
     single packet handler, so the stage is the identity that changes. -->
{#key room.stage}
    {#if room.isInRoom}
        <ChatBubbleLayer />
        <ChatHistoryView />
    {/if}
{/key}
