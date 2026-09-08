<script lang="ts">
    import type { Snippet } from 'svelte';
    import {
        BORDER_SKINS,
        type BorderVariant,
        type SurfaceSkin,
    } from '#base/theme/skins/surface';
    import NineSlice from './NineSlice.svelte';
    import SunkBorderSkin from './SunkBorderSkin.svelte';

    type Props = {
        variant?: BorderVariant | 102;
        tint?: string;
        hoverTint?: string;
        blend?: number;
        class?: string;
        children?: Snippet;
    };
    const {
        variant = 2,
        tint,
        hoverTint,
        blend = 1,
        class: className = '',
        children,
    }: Props = $props();
    const skin: SurfaceSkin | undefined = $derived(
        variant === 102 ? undefined : BORDER_SKINS[variant],
    );
</script>

<div class="border-surface relative isolate {className}">
    {#if variant === 102}<SunkBorderSkin />{:else if skin}<NineSlice
            {...skin}
            {tint}
            opacity={blend}
        />{/if}
    {#if hoverTint && skin}
        <div
            class="border-hover-skin pointer-events-none absolute inset-0 -z-10 opacity-0"
        >
            <NineSlice {...skin} tint={hoverTint} opacity={blend} />
        </div>
    {/if}
    {#if skin?.overlay}
        <NineSlice
            image={skin.overlay}
            slice={skin.slice}
            width={skin.width}
            opacity={blend}
        />
    {/if}
    {@render children?.()}
</div>

<style>
    .border-surface:hover > .border-hover-skin,
    .border-surface:focus-within > .border-hover-skin {
        opacity: 1;
    }
</style>
