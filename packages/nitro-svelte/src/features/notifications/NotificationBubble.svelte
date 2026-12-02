<script lang="ts">
    import { fade } from 'svelte/transition';
    import { prefersReducedMotion } from 'svelte/motion';
    import type { NotificationItem } from './notifications.state.svelte';
    import { TimerBag } from '#base/lib/TimerBag';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';

    const { item, ondismiss }: { item: NotificationItem; ondismiss: () => void } =
        $props();
    let hovering = $state(false);
    let focused = $state(false);
    let imageFailed = $state(false);
    const icon = $derived(imageFailed ? undefined : item.icon);
    $effect(() => {
        if (hovering || focused) return;
        const timers = new TimerBag();
        timers.timeout(ondismiss, 16000);
        return () => timers.disposeAll();
    });
    const duration = $derived(prefersReducedMotion.current ? 0 : 1000);
</script>

<button
    type="button"
    class="notice"
    class:with-icon={icon !== undefined}
    aria-label={item.message}
    onpointerenter={() => {
        hovering = true;
    }}
    onpointerleave={() => {
        hovering = false;
    }}
    onfocus={() => {
        focused = true;
    }}
    onblur={() => {
        focused = false;
    }}
    onclick={() => {
        ondismiss();
        item.onOpen?.();
    }}
    transition:fade={{ duration }}
>
    <Border variant={1} class="notice-skin">
        {#if icon}
            <span class="icon">
                {#if 'badgeCode' in icon}<BadgeImage
                        code={icon.badgeCode}
                        size={50}
                    />{:else}<img
                        src={icon.imageUrl}
                        alt=""
                        onerror={() => (imageFailed = true)}
                    />{/if}
            </span>
        {/if}
        <span class="message"
            ><FlashLabel
                text={item.message}
                textStyle="bold_advanced"
                size={9}
                color={0xffffff}
                onloadfont={loadFlashFont}
                wrap={12}
            /></span
        >
    </Border>
</button>

<style>
    .notice {
        width: 190px;
        pointer-events: auto;
        cursor: pointer;
        text-align: left;
        color: white;
    }
    .notice :global(.notice-skin) {
        min-height: 66px;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        column-gap: 8px;
        padding: 8px;
    }
    .notice.with-icon :global(.notice-skin) {
        grid-template-columns: 50px minmax(0, 1fr);
    }
    .icon {
        display: grid;
        width: 50px;
        height: 50px;
        place-items: center;
        image-rendering: var(--ui-image-rendering);
    }
    .icon img {
        max-width: 100%;
        max-height: 100%;
    }
    .message {
        min-width: 0;
    }
</style>
