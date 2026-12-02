<script lang="ts">
    import type { LayoutRegion } from '#base/ui/layout/layout';
    import { skinTintMatrix } from '#base/theme/skins/surface';
    const {
        sprite,
        image,
        tint,
    }: { sprite: LayoutRegion; image: string; tint?: string } = $props();
    const id = $props.id();
</script>

{#if tint}
    <svg class="pointer-events-none absolute size-0" aria-hidden="true"
        ><defs
            ><filter {id} color-interpolation-filters="sRGB"
                ><feColorMatrix type="matrix" values={skinTintMatrix(tint)} /></filter
            ></defs
        ></svg
    >
{/if}
<span
    aria-hidden="true"
    class="pixel-art pointer-events-none block shrink-0"
    style:width={sprite.width + 'px'}
    style:height={sprite.height + 'px'}
    style:background-image={'url(' + image + ')'}
    style:background-position={-sprite.x + 'px ' + -sprite.y + 'px'}
    style:filter={tint ? 'url(#' + id + ')' : undefined}
></span>
