<script lang="ts">
    import { innerHeight } from 'svelte/reactivity/window';
    import { notifications } from './notifications.state.svelte';
    import NotificationBubble from './NotificationBubble.svelte';
    import NotificationPopup from './NotificationPopup.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';

    const { top }: { top: number } = $props();
    const count = $derived(
        Math.max(1, Math.floor(((innerHeight.current ?? 768) - top - 50) / 70)),
    );
</script>

<div
    class="notification-stack"
    aria-live="polite"
    aria-relevant="additions"
    style:top={top + 'px'}
    style:z-index={windows.modalZIndex - 1}
>
    {#each notifications.items.slice(0, count) as item (item.id)}
        <NotificationBubble {item} ondismiss={() => notifications.dismiss(item.id)} />
    {/each}
</div>

{#each notifications.dialogs as dialog, index (dialog.id)}
    <div inert={index !== notifications.dialogs.length - 1}>
        <NotificationPopup
            item={dialog}
            active={index === notifications.dialogs.length - 1}
            onclose={() => notifications.dismissDialog(dialog.id)}
        />
    </div>
{/each}

<style>
    .notification-stack {
        position: absolute;
        right: 5px;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        pointer-events: none;
    }
</style>
