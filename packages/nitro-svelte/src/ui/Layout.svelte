<script lang="ts" generics="Name extends string">
    import type { Snippet } from 'svelte';

    import {
        type LayoutDefinition,
        layoutRegionNames,
        regionStyle,
    } from '#base/theme/layouts/layout';

    type Props = {
        definition: LayoutDefinition<Name>;
        regions: Record<Name, Snippet>;
    };

    const { definition, regions }: Props = $props();
    const names = $derived(layoutRegionNames(definition));
</script>

<div
    class="relative h-full w-full flex-[1_0_auto]"
    style:min-width="{definition.width}px"
    style:min-height="{definition.height}px"
>
    {#each names as name (name)}
        <div
            class="absolute flex min-h-0 min-w-0 flex-col"
            data-layout-region={name}
            style={regionStyle(definition, definition.regions[name])}
        >
            {@render regions[name]()}
        </div>
    {/each}
</div>
