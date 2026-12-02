<script lang="ts">
    import { skinTintMatrix } from '#base/theme/skins/surface';
    const { tint }: { tint?: string } = $props();
    const id = $props.id();
</script>

{#if tint}
    <svg class="pointer-events-none absolute size-0" aria-hidden="true">
        <defs
            ><filter {id} color-interpolation-filters="sRGB"
                ><feColorMatrix type="matrix" values={skinTintMatrix(tint)} /></filter
            ></defs
        >
    </svg>
{/if}
<!-- Decorative only. The native parent owns interaction and accessibility. -->
<span
    class="skin-background"
    style:filter={tint ? `url(#${id})` : undefined}
    aria-hidden="true"
></span>

<style>
    .skin-background {
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border: 0 solid transparent;
        border-image-source: var(--skin-default-image);
        border-image-slice: var(--skin-slice);
        border-image-width: var(--skin-width);
        border-image-repeat: stretch;
        image-rendering: var(--ui-image-rendering);
    }

    :global(.skin-control:hover) > .skin-background {
        border-image-source: var(--skin-hover-image);
    }

    :global(.skin-control:active) > .skin-background {
        border-image-source: var(--skin-pressed-image);
    }

    :global(.skin-control[data-skin-selected='true']) > .skin-background {
        border-image-source: var(--skin-selected-image);
    }

    :global(.skin-control[data-skin-selected='true']:hover) > .skin-background {
        border-image-source: var(--skin-selected-hover-image);
    }

    :global(.skin-control[data-skin-selected='true']:active) > .skin-background {
        border-image-source: var(--skin-selected-pressed-image);
    }

    :global(.skin-control:disabled) > .skin-background {
        border-image-source: var(--skin-disabled-image);
    }

    :global(.skin-control:disabled[data-skin-selected='true']) > .skin-background {
        border-image-source: var(--skin-selected-disabled-image);
    }
</style>
