<script lang="ts">
    import type { Snippet } from 'svelte';
    import { resizedLayoutPosition, type LayoutRegion } from '#base/ui/layout/layout';
    const {
        list,
        children,
    }: {
        list: LayoutRegion & { params: number; variables: { spacing: string } };
        children: Snippet;
    } = $props();
    let width = $state(0);
    const origin = $derived(
        resizedLayoutPosition(list, width || list.width, list.height),
    );
</script>

<div
    class="absolute flex w-max items-start"
    style:left={origin.x + 'px'}
    style:top={origin.y + 'px'}
    style:gap={list.variables.spacing + 'px'}
    style:height={list.height + 'px'}
    bind:clientWidth={width}
>
    {@render children()}
</div>
