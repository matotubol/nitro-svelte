<script lang="ts">
    import { untrack } from 'svelte';
    import { NitroLogger } from '@nitrodevco/nitro-api';
    import type {
        ProductPreview,
        ProductPreviewContent,
        PreviewAvatarAction,
    } from '@nitrodevco/nitro-renderer';
    import { boot } from '#base/runtime/boot/boot.svelte';
    import { createProductPreview } from '#base/runtime/stage/productPreview';
    import Button from '#base/ui/controls/Button.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { productPreviewLayout as layout } from './productPreviewLayout.generated';

    const {
        content,
        label,
        controls = true,
    }: {
        content?: ProductPreviewContent;
        label: string;
        controls?: boolean;
    } = $props();
    let canvas: HTMLCanvasElement | undefined = $state();
    let host: HTMLDivElement | undefined = $state();
    let preview = $state.raw<ProductPreview>();
    let action = $state<PreviewAvatarAction>('std');
    let zoomed = $state(true);
    const actions: PreviewAvatarAction[] = ['std', 'mv', 'sit', 'lay'];
    const actionNames = { std: 'Stand', mv: 'Walk', sit: 'Sit', lay: 'Lie down' };
    const nextAction = $derived(
        actions[(actions.indexOf(action) + 1) % actions.length],
    );

    $effect(() => {
        if (!canvas || !host || boot.phase !== 'connecting') return;
        const surface = canvas;
        const current = createProductPreview(surface);
        preview = current;
        const observer = new ResizeObserver(([entry]) => {
            surface.width = Math.max(1, Math.floor(entry.contentRect.width));
            surface.height = Math.max(1, Math.floor(entry.contentRect.height));
            current.handle.resize(surface.width, surface.height);
            current.handle.markDirty();
        });
        observer.observe(host);
        return () => {
            observer.disconnect();
            current.dispose();
        };
    });

    $effect(() => {
        const current = preview;
        const selection = content;
        if (
            !current ||
            !selection ||
            (selection.kind === 'avatar' && !boot.isAvatarReady)
        )
            return;
        untrack(() => {
            void current
                .select(selection)
                .catch(error => NitroLogger.error('Product preview failed', error));
        });
    });

    $effect(() => {
        preview?.setAction(action);
    });
    $effect(() => {
        preview?.setZoomed(zoomed);
    });
    $effect(() => {
        preview?.handle.setPaused(!content);
    });
</script>

<div class="relative h-full w-full overflow-hidden" bind:this={host}>
    <canvas
        bind:this={canvas}
        width="360"
        height="240"
        class="h-full w-full [image-rendering:pixelated]"
        aria-label={label}
    ></canvas>
    {#if controls && content && content.kind !== 'surface'}
        <Button
            family="containerButton"
            variant={5}
            class="!min-h-0 !min-w-0 !p-0"
            style={regionStyle(layout, layout.regions.rotate_avatar_left)}
            aria-label="Rotate left"
            onclick={() => preview?.rotate(false)}
            ><span
                class="habbo-icon icon-arrow-left absolute top-[7px] left-[7px] brightness-0"
                aria-hidden="true"
            ></span></Button
        >
        <Button
            family="containerButton"
            variant={5}
            class="!min-h-0 !min-w-0 !p-0"
            style={regionStyle(layout, layout.regions.rotate_avatar_right)}
            aria-label="Rotate right"
            onclick={() => preview?.rotate(true)}
            ><span
                class="habbo-icon icon-arrow-right absolute top-[7px] left-[9px] brightness-0"
                aria-hidden="true"
            ></span></Button
        >
        {#if content.kind === 'avatar'}
            <RegionButton
                interaction="lifted"
                style={regionStyle(layout, layout.regions.toggle_preview_zoom)}
                aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                aria-pressed={zoomed}
                onclick={() => (zoomed = !zoomed)}
            >
                <img
                    class="mx-auto [image-rendering:pixelated]"
                    src="/assets/flash/room/preview-magnifier.png"
                    alt=""
                />
            </RegionButton>
            <RegionButton
                interaction="lifted"
                style={regionStyle(layout, layout.regions.toggle_preview_magic)}
                aria-label={actionNames[nextAction]}
                onclick={() => (action = nextAction)}
            >
                <img
                    class="absolute top-0 -left-[10px] max-w-none [image-rendering:pixelated]"
                    src="/assets/flash/avatareditor/generic-tab-icon.png"
                    alt=""
                />
            </RegionButton>
        {/if}
    {/if}
</div>
