<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import { innerWidth, innerHeight } from 'svelte/reactivity/window';
    import type { ForumDataMessageType } from '@nitrodevco/nitro-packets';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import ForumBanner from './ForumBanner.svelte';
    import { forumLayouts } from './forumLayouts.generated';
    const {
        kind,
        origin,
        title,
        forum,
        onclose,
        children,
    }: {
        kind: 'compose' | 'settings';
        origin: { x: number; y: number };
        title: string;
        forum: ForumDataMessageType;
        onclose: () => void;
        children: Snippet;
    } = $props();
    const layout = $derived(forumLayouts[kind]);
    const width = $derived(Math.min(layout.width, innerWidth.current ?? layout.width));
    const height = $derived(Math.min(layout.height, (innerHeight.current ?? 640) - 72));
    $effect(() => {
        const instance = kind;
        untrack(() => windows.bringToFront('forums', instance));
    });
</script>

<FloatingPanel
    id="forums"
    instance={kind}
    variant={3}
    {title}
    {width}
    {height}
    initialX={Math.max(0, Math.min(origin.x, (innerWidth.current ?? width) - width))}
    initialY={Math.max(0, Math.min(origin.y, (innerHeight.current ?? height) - height))}
    contentHorizontalInset={1}
    contentBottomInset={4}
    {onclose}
>
    <div class="dialog" style:zoom={Math.min(1, (height - 37) / (layout.height - 37))}>
        <ForumBanner
            title={forum.name}
            description={forum.description}
            {forum}
        />{@render children()}
    </div>
</FloatingPanel>

<style>
    .dialog {
        display: flex;
        flex: 1;
        min-height: 0;
        overflow: hidden;
        flex-direction: column;
        font:
            12px/16px Ubuntu,
            sans-serif;
        color: #222;
    }
</style>
