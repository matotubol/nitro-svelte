<script lang="ts">
    import type { Snippet } from 'svelte';
    import {
        BORDER_SKINS,
        type BorderVariant,
        type SurfaceSkin,
    } from '#base/theme/skins/surface';
    import NineSlice from './NineSlice.svelte';

    type Props = {
        variant?: BorderVariant;
        tint?: string;
        blend?: number;
        class?: string;
        children?: Snippet;
    };
    const {
        variant = 2,
        tint,
        blend = 1,
        class: className = '',
        children,
    }: Props = $props();
    const skin: SurfaceSkin = $derived(BORDER_SKINS[variant]);
</script>

<div class="relative isolate {className}">
    <NineSlice {...skin} {tint} opacity={blend} />
    {#if skin.overlay}
        <NineSlice
            image={skin.overlay}
            slice={skin.slice}
            width={skin.width}
            opacity={blend}
        />
    {/if}
    {@render children?.()}
</div>
