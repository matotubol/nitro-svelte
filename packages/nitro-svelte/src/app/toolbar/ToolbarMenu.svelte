<script lang="ts">
    import type { Snippet } from 'svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { barLayout } from './toolbarLayout.generated';
    import { menuFrames } from './menuItems.generated';

    const {
        id,
        label,
        menu,
        children,
    }: {
        id: string;
        label: string;
        menu: keyof typeof menuFrames;
        children: Snippet;
    } = $props();
    const frame = $derived(menuFrames[menu]);
</script>

<div
    {id}
    role="group"
    aria-label={label}
    class="pointer-events-auto absolute left-[3px]"
    style:bottom={barLayout.height + 'px'}
    style:z-index={windows.overlayZIndex}
>
    <Border variant={frame.style} tint={frame.tint}>
        <div
            class="flex items-start"
            style:height={frame.height + 'px'}
            style:gap={frame.spacing + 'px'}
            style:padding-left={frame.left + 'px'}
            style:padding-top={frame.top + 'px'}
        >
            {@render children()}
            <span aria-hidden="true" style:width={frame.spacer + 'px'}></span>
        </div>
    </Border>
</div>
