<script lang="ts">
    import { RoomObjectUserType } from '@nitrodevco/nitro-api';
    import { untrack } from 'svelte';

    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';

    import type { BubbleElements } from '../ChatBubbleFlow';
    import type { ChatEntry } from '../chat.state.svelte';
    import { chatStyleFor } from '../chatStyles';

    type Props = {
        entry: ChatEntry;
        history?: boolean;
        /** Hands the element to the flow, which owns its position from here on. */
        onattach?: (entry: ChatEntry, elements: BubbleElements) => void;
        ondetach?: (entry: ChatEntry) => void;
    };

    const { entry, history = false, onattach, ondetach }: Props = $props();

    const style = $derived(chatStyleFor(entry.styleId));
    const showHead = $derived(
        !!entry.figure && entry.userType !== RoomObjectUserType.Pet && style.hasFace,
    );

    let root = $state<HTMLDivElement>();
    let tail = $state<HTMLDivElement>();

    /*
     * The line mounts hidden at the origin; the flow warps it into place on the next
     * frame. untrack, both ways: registration must happen exactly once, and without it
     * the callback props (Svelte re-reads them through getters) become dependencies — a
     * re-run would drop a mid-column bubble back to the birth slot.
     */
    $effect(() => {
        const element = root;

        if (!element || history) return;

        const elements: BubbleElements = { root: element, tail };

        untrack(() => onattach?.(entry, elements));

        return () => untrack(() => ondetach?.(entry));
    });
</script>

<div
    bind:this={root}
    class="chat-bubble-container bubble-{entry.styleId}"
    class:system-style={style.system}
    class:history
>
    <div class="chat-bubble">
        <div class="chat-bubble-skin"></div>
        <div class="chat-bubble-head">
            {#if showHead}
                <!-- the fixed 50x50 face viewport, halved by CSS: 'avatar' would resize
                     per figure and break the style's faceXY -->
                <AvatarImage
                    figure={entry.figure}
                    gender={entry.gender}
                    headOnly
                    direction={2}
                    offsetY={0}
                    crop="face"
                />
            {/if}
        </div>
        <div
            class="chat-bubble-text"
            class:shout={entry.kind === 'shout'}
            class:whisper={entry.kind === 'whisper'}
        >
            <!-- eslint-disable-next-line svelte/no-useless-mustaches -- an expression, not literal text: Svelte trims the trailing space inside <b> and the name runs into the line -->
            {#if entry.name && !style.anonymous}<b>{entry.name}:{' '}</b
                >{/if}{entry.text}
        </div>
    </div>
    {#if !style.anonymous && !history}
        <div bind:this={tail} class="chat-bubble-pointer"></div>
    {/if}
</div>

<style>
    .chat-bubble-container.history {
        position: relative;
        visibility: visible;
        width: fit-content;
        max-width: 100%;
        will-change: auto;
    }

    .history .chat-bubble-text {
        max-height: none;
    }

    /* Position is written by ChatBubbleFlow as a transform, so top/left stay at 0. */
    .chat-bubble-container {
        position: absolute;
        top: 0;
        left: 0;
        visibility: hidden;
        will-change: transform;
    }

    /* deliberately not interactive: eating room clicks under every line breaks walking */
    .chat-bubble {
        position: relative;
        /* the nine-slice cannot draw smaller than its own caps: below (baseW - 1) x
           (baseH - 1) they squash into each other and the art tears */
        min-width: calc(var(--chat-bubble-min-w, 50) * 1px);
        min-height: calc(var(--chat-bubble-min-h, 23) * 1px);
        max-width: var(--chat-bubble-width, 350px);
        /* `textFieldMargins` = left, top, right, bottom */
        padding: calc(var(--chat-bubble-pad-t, 4) * 1px)
            calc(var(--chat-bubble-pad-r, 12) * 1px)
            calc(var(--chat-bubble-pad-b, 5) * 1px)
            calc(var(--chat-bubble-pad-l, 32) * 1px);
    }

    /* `9sliceWH` is `1,1` in all 90 shipped styles: the stretchable region is a single
       pixel of flat fill, so every cap keeps its natural size at any bubble size. */
    .chat-bubble-skin {
        position: absolute;
        inset: 0;
        pointer-events: none;
        border-style: solid;
        border-width: calc(var(--chat-bubble-slice-t, 6) * 1px)
            calc(var(--chat-bubble-slice-r, 10) * 1px)
            calc(var(--chat-bubble-slice-b, 6) * 1px)
            calc(var(--chat-bubble-slice-l, 28) * 1px);
        border-image-source: var(--chat-bubble-src);
        border-image-slice: var(--chat-bubble-slice-t, 6) var(--chat-bubble-slice-r, 10)
            var(--chat-bubble-slice-b, 6) var(--chat-bubble-slice-l, 28) fill;
        border-image-width: calc(var(--chat-bubble-slice-t, 6) * 1px)
            calc(var(--chat-bubble-slice-r, 10) * 1px)
            calc(var(--chat-bubble-slice-b, 6) * 1px)
            calc(var(--chat-bubble-slice-l, 28) * 1px);
        border-image-repeat: stretch;
        image-rendering: pixelated;
    }

    /*
     * `faceXY` names the slot's CENTRE and flash floors the top at 1px. The 50x50 crop is
     * kept and halved by CSS rather than rasterised at 25x25, which drops every other
     * pixel — hence no `pixelated` here either. A face taller than the bubble is cropped
     * from the top, keeping the chin, which is what flash does.
     */
    .chat-bubble-head {
        position: absolute;
        overflow: hidden;
        top: max(
            1px,
            calc(
                (var(--chat-bubble-face-y, 12) * 1px) -
                    (var(--chat-bubble-face-size, 25) * 0.5px)
            )
        );
        left: calc(var(--chat-bubble-face-x, 13) * 1px);
        width: calc(var(--chat-bubble-face-size, 25) * 1px);
        height: calc(var(--chat-bubble-face-size, 25) * 1px);
        max-height: 100%;
        transform: translateX(-50%);
    }

    .chat-bubble-head :global(.avatar-image) {
        position: absolute;
        bottom: 0;
        left: 0;
        transform: scale(var(--chat-bubble-face-render-scale, 0.5));
        transform-origin: bottom left;
        image-rendering: auto;
    }

    /* regPoints names Ubuntu at 12 for every style but the two large notification
       bubbles; the text-size setting scales that and only that, so the nine-slice grows
       around the text. The colour is per style, not decorative — a dozen are on dark. */
    .chat-bubble-text {
        position: relative;
        z-index: 1;
        overflow-wrap: break-word;
        font-family: Ubuntu;
        color: var(--chat-bubble-text-color, #000000);
        font-size: calc(
            var(--chat-bubble-font-size, 12) * var(--chat-font-scale, 1) * 1px
        );
        line-height: 1.25;
        /* past 108px of text flash masks the overflow rather than growing the bubble */
        max-height: calc(
            var(--chat-bubble-max-h, 108px) - (var(--chat-bubble-pad-t, 4) * 1px) -
                (var(--chat-bubble-pad-b, 5) * 1px)
        );
        overflow: hidden;
    }

    /* system styles — notifications, bot lines — are exempt from that cap */
    .system-style .chat-bubble-text {
        max-height: none;
    }

    /* flash wraps a shout's body in <b>, and anything else in <i> at 0.6 alpha */
    .chat-bubble-text.shout,
    .chat-bubble-text b {
        font-family: UbuntuBold;
    }

    .chat-bubble-text.whisper {
        font-family: UbuntuItalics;
        opacity: 0.6;
    }

    /* `left` is written per frame by the flow. The vertical offset is
       `background.height - pointerY` measured up from the bottom, which keeps the tail
       attached however tall the bubble grows. */
    .chat-bubble-pointer {
        position: absolute;
        left: 0;
        bottom: calc(var(--chat-bubble-pointer-bottom, 0) * 1px);
        width: var(--chat-bubble-pointer-w, 9px);
        height: var(--chat-bubble-pointer-h, 6px);
        background-image: var(--chat-bubble-pointer-src);
        background-repeat: no-repeat;
        image-rendering: pixelated;
    }
</style>
