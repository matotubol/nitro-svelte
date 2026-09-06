<script lang="ts">
    import { skinTintMatrix } from '#base/theme/skins/surface';

    type Props = {
        image: string;
        slice: string;
        width: string;
        tint?: string;
        opacity?: number;
    };
    const { image, slice, width, tint, opacity = 1 }: Props = $props();
    const id = $props.id();
</script>

{#if tint}
    <svg class="pointer-events-none absolute size-0" aria-hidden="true">
        <defs>
            <filter {id} color-interpolation-filters="sRGB">
                <feColorMatrix type="matrix" values={skinTintMatrix(tint)} />
            </filter>
        </defs>
    </svg>
{/if}
<span
    class="pixel-art pointer-events-none absolute inset-0 -z-10 border-0 border-solid border-transparent"
    aria-hidden="true"
    style:border-image-source={image}
    style:border-image-slice={slice}
    style:border-image-width={width}
    style:border-image-repeat="stretch"
    style:filter={tint ? `url(#${id})` : undefined}
    style:opacity
></span>
