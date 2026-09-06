<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLButtonAttributes } from 'svelte/elements';
    import { REGION_SKINS, type RegionStyle } from '#base/theme/skins/region';

    type Props = Omit<HTMLButtonAttributes, 'children'> & {
        children: Snippet;
        interaction?: RegionStyle;
        ref?: HTMLButtonElement;
    };
    let {
        children,
        interaction = 'none',
        ref = $bindable(),
        class: className = '',
        type = 'button',
        ...attributes
    }: Props = $props();
</script>

<!-- Flash region controls have a hit area and dynamic style, but no button frame. -->
<button
    bind:this={ref}
    {...attributes}
    {type}
    class="region-button border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:cursor-default disabled:opacity-20 {REGION_SKINS[
        interaction
    ]} {className}"
>
    {@render children()}
</button>

<style>
    @layer components {
        .region-button {
            position: relative;
        }
    }
</style>
