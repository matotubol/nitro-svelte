<script lang="ts">
    import type { Snippet } from 'svelte';

    import Tooltip from '#base/ui/Tooltip.svelte';

    type Props = {
        /** sprite class from theme/icons.css — supplies background-image, width, height */
        icon: string;
        /** accessible name; required for interactive icons, ignored for decorative ones */
        label?: string;
        onclick?: () => void;
        /** set only on menu triggers — drives aria-expanded / aria-controls */
        expanded?: boolean;
        controls?: string;
        ref?: HTMLElement;
        children?: Snippet;
    };

    let {
        icon,
        label,
        onclick,
        expanded,
        controls,
        ref = $bindable(),
        children,
    }: Props = $props();
</script>

<!--
    An icon with no handler renders as an inert <span>, not a <button>: it gets no
    pointer cursor, no hover lift and no tab stop, so the toolbar never advertises
    an affordance it does not have. Wiring a feature up later is one `onclick` prop
    and the icon becomes a real button on its own. (nitro-react renders every icon
    as a clickable div, so half the bar looks live and does nothing.)
-->
{#if onclick}
    <Tooltip text={label ?? ''}>
        <button
            bind:this={ref}
            type="button"
            class="toolbar-icon {icon}"
            aria-label={label}
            aria-expanded={expanded}
            aria-controls={controls}
            {onclick}
        >
            {@render children?.()}
        </button>
    </Tooltip>
{:else}
    <span bind:this={ref} class="toolbar-icon {icon}" aria-hidden="true">
        {@render children?.()}
    </span>
{/if}

<style>
    .toolbar-icon {
        display: inline-block;
        flex-shrink: 0;
        padding: 0;
        border: 0;
        background-color: transparent;
        background-repeat: no-repeat;
        background-position: center;
        outline: 0;
        /* toolbar sprites are pixel art shown at natural size; keep them crisp when
           the browser upscales them on a HiDPI screen */
        image-rendering: pixelated;
        filter: drop-shadow(1px 1px 0 rgb(0 0 0 / 0.3));
    }

    button.toolbar-icon {
        cursor: pointer;
        transition: translate 80ms ease-out;
    }

    button.toolbar-icon:hover {
        translate: -1px -1px;
        filter: drop-shadow(2px 2px 0 rgb(0 0 0 / 0.65));
    }

    button.toolbar-icon:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: 2px;
    }

    button.toolbar-icon:active {
        translate: 0 0;
        opacity: 0.7;
    }
</style>
