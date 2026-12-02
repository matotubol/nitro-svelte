<script lang="ts">
    import { groupLayouts } from './groupLayouts.generated';
    import { groupRegion } from './groupGeometry';
    import Border from '#base/ui/surfaces/Border.svelte';
    const {
        primary,
        secondary,
        confirm,
    }: { primary: string; secondary: string; confirm: boolean } = $props();
    const r = groupLayouts.group_management_window.regions;
    const prefix = $derived(
        confirm ? ('step_cont_4/border6' as const) : ('step_cont_3/border2' as const),
    );
</script>

<div style={groupRegion(r[prefix])}>
    <Border variant={r[prefix].style} class="size-full">
        <div class="swatch-inset">
            <Border
                variant={r[`${prefix}/border1`].style}
                tint={r[`${prefix}/border1`].color}
                class="size-full"
            />
        </div>
        <div class="swatches">
            {#each [primary, secondary] as color, index (index)}
                <span class="swatch" style:--swatch={'#' + color}></span>
            {/each}
        </div>
    </Border>
</div>

<style>
    .swatch-inset {
        position: absolute;
        inset: 4px;
    }
    .swatches {
        position: absolute;
        left: 8px;
        top: 8px;
        display: flex;
        gap: 4px;
    }
    .swatch {
        display: block;
        position: relative;
        width: 36px;
        height: 30px;
        background: url('/assets/flash/groups/group_guild_color_btm.png') no-repeat;
    }
    .swatch::after {
        position: absolute;
        inset: 0;
        content: '';
        mask: url('/assets/flash/groups/group_guild_color_top.png') no-repeat;
        background: var(--swatch);
    }
</style>
