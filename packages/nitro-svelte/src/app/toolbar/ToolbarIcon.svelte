<script lang="ts">
    import type { Snippet } from 'svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import type {
        friendControls,
        friendTools,
        toolbarIcons,
    } from './toolbarLayout.generated';
    import FlashTooltip from '#base/ui/overlays/FlashTooltip.svelte';

    type Icon =
        | (typeof toolbarIcons)[keyof typeof toolbarIcons]
        | (typeof friendTools)[keyof typeof friendTools]
        | (typeof friendControls)[keyof typeof friendControls];
    type Props = {
        icon: Icon;
        label: string;
        shown?: boolean;
        onclick?: () => void;
        expanded?: boolean;
        controls?: string;
        avatar?: Snippet;
    };
    const {
        icon,
        label,
        shown = true,
        onclick,
        expanded,
        controls,
        avatar,
    }: Props = $props();
    const caption = $derived(icon.tooltip ? i18n.t(icon.tooltip) : '');
</script>

{#snippet artwork()}
    <span class="artwork" aria-hidden="true">
        {#each icon.layers as layer, index (index)}
            <span
                class:etched={layer.etched}
                style={regionStyle(icon, layer)}
                style:opacity={layer.blend}
            >
                {#if layer.sprite}
                    <span
                        class="bitmap"
                        style:background-image={'url(' + layer.sprite + ')'}
                        style:background-position={layer.bitmapX +
                            'px ' +
                            layer.bitmapY +
                            'px'}
                    ></span>
                {:else}
                    <span class="avatar-clip">{@render avatar?.()}</span>
                {/if}
            </span>
        {/each}
    </span>
{/snippet}

<FlashTooltip text={shown ? caption : ''}>
    {#if onclick}
        <button
            type="button"
            class="hit"
            style:width={icon.width + 'px'}
            style:height={icon.height + 'px'}
            aria-label={caption || label}
            aria-expanded={expanded}
            aria-controls={controls}
            {onclick}
        >
            {@render artwork()}
        </button>
    {:else}
        <span
            class="hit"
            aria-hidden="true"
            style:width={icon.width + 'px'}
            style:height={icon.height + 'px'}
        >
            {@render artwork()}
        </span>
    {/if}
</FlashTooltip>

<style>
    .hit,
    .artwork,
    .bitmap {
        display: block;
    }
    .hit {
        position: relative;
        border: 0;
        padding: 0;
        background: transparent;
        image-rendering: var(--ui-image-rendering);
    }
    button.hit {
        cursor: pointer;
    }
    .hit:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: -2px;
    }
    .artwork,
    .bitmap,
    .avatar-clip {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }
    .bitmap {
        background: center / auto no-repeat;
    }
    /* The 50px face bitmap is masked before being centred in the 44x41 viewport. */
    .avatar-clip {
        inset: -4px auto auto -3px;
        width: 50px;
        height: 50px;
        clip-path: circle(20px at 25px 25px);
    }
    .etched {
        filter: drop-shadow(1px 1px 0 #00000048);
    }
    /* lifted_hover moves the artwork. The XML hit region stays in its slot. */
    .hit:hover .artwork {
        translate: -1px -1px;
    }
    .hit:hover .etched {
        filter: drop-shadow(2px 2px 0 #00000080);
    }
    .hit:active .artwork {
        translate: 1px 0;
        filter: var(--toolbar-pressed-filter);
    }
    .hit:active .etched {
        filter: drop-shadow(-1px -1px 0 #00000048);
    }
</style>
