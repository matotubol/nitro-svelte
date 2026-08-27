<script lang="ts">
    import type { Snippet } from 'svelte';

    type Props = {
        id: string;
        label: string;
        ref?: HTMLElement;
        children: Snippet;
    };

    let { id, label, ref = $bindable(), children }: Props = $props();
</script>

<!--
    A disclosure, not an ARIA menu: role="menu" contracts to full arrow-key roving
    focus, and a half-implemented menu pattern is worse for a screen reader than a
    labelled group of ordinary buttons that Tab already walks correctly. The
    trigger carries aria-expanded / aria-controls.
-->
<div bind:this={ref} {id} class="toolbar-menu" aria-label={label}>
    {@render children()}
</div>

<style>
    .toolbar-menu {
        position: absolute;
        bottom: 3rem;
        left: 0.25rem;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-width: 3.75rem;
        height: 3.4375rem;
        padding-inline: 0.75rem;
        border-image-source: var(--toolbar-menu-image);
        border-image-slice: 6 6 6 6 fill;
        border-image-width: 6px;
        pointer-events: auto;
    }
</style>
