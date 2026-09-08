<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import AvatarPartImage from '#base/ui/avatar/AvatarPartImage.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { avatarEditor as editor } from '../avatarEditor.state.svelte';
    import { avatarEditorLayout as layout } from '../avatarEditorLayout.generated';
    import { editorColorLayers } from '../avatarEditorFigure';
    const art = '/assets/flash/avatareditor/';
</script>

{#key editor.partType}
    <ScrollArea style={regionStyle(layout, layout.regions.parts)} aria-label="Clothing">
        <div
            class="grid auto-rows-[50px] grid-cols-[repeat(auto-fill,50px)] justify-between"
        >
            {#if editor.removable}
                <button
                    type="button"
                    class="part-cell relative grid place-items-center"
                    aria-label="Remove item"
                    aria-pressed={!editor.currentPart}
                    onclick={() => editor.selectPart(-1)}
                    ><img src="{art}clear-icon.png" alt="" /></button
                >
            {/if}
            {#each editor.sets as part (part.id)}
                {@const colorCount = editorColorLayers(part)}
                <button
                    type="button"
                    style:width={`${layout.thumbnail.width}px`}
                    style:height={`${layout.thumbnail.height}px`}
                    class="part-cell relative grid place-items-center overflow-hidden disabled:opacity-20"
                    aria-label="{editor.partType} {part.id}"
                    aria-pressed={editor.currentPart?.id === part.id}
                    disabled={(part.club ?? 0) > user.clubLevel}
                    title={(part.club ?? 0) > user.clubLevel
                        ? 'Habbo Club required'
                        : undefined}
                    onclick={() => editor.selectPart(part.id)}
                >
                    <AvatarPartImage
                        type={editor.partType}
                        setId={part.id}
                        colors={editor.thumbnailColors.slice(0, colorCount)}
                        placeholder="{art}loading-icon.png"
                    />
                    {#if part.club}<img
                            src="{art}hc-small-icon.png"
                            alt="HC"
                            class="absolute right-0 bottom-0"
                        />{/if}
                    {#if part.sellable}<img
                            src="{art}sellable-icon.png"
                            alt="Wearable"
                            class="absolute bottom-0 left-0"
                        />{/if}
                </button>
            {/each}
        </div>
        {#if editor.sets.length === 0}<p class="p-4">
                {i18n.t(
                    'avatar.editor.content.notification',
                    'No clothing available in this category.',
                )}
            </p>{/if}
    </ScrollArea>
{/key}
{#each [0, 1] as layer (layer)}
    {#if editor.colorLayers > layer}
        <ScrollArea
            style={regionStyle(layout, {
                ...layout.regions.palette0,
                x:
                    layout.regions.palette0.x +
                    (layer === 0 ? 0 : (layout.regions.parts.width + 10) / 2),
                width:
                    editor.colorLayers === 1
                        ? layout.regions.parts.width
                        : (layout.regions.parts.width - 10) / 2,
            })}
            aria-label="Color {layer + 1}"
        >
            <div
                class="grid auto-rows-[23px] grid-cols-[repeat(auto-fill,15px)] justify-between"
            >
                {#each editor.colors as color (color.id)}
                    <button
                        type="button"
                        class="relative mx-px disabled:opacity-30"
                        style:width={`${layout.color.width}px`}
                        style:height={`${layout.color.height}px`}
                        style:background-color="#{color.hexCode ?? 'FFFFFF'}"
                        style:background-image="url({art}{editor.currentPart?.colors[
                            layer
                        ] === color.id
                            ? 'color-border-selected.png'
                            : 'color-border.png'})"
                        aria-label="Color {color.id}, layer {layer + 1}"
                        aria-pressed={editor.currentPart?.colors[layer] === color.id}
                        disabled={(color.club ?? 0) > user.clubLevel}
                        onclick={() => editor.selectColor(color.id, layer)}
                    >
                        {#if color.club}<img
                                src="{art}hc-small-icon.png"
                                alt="HC"
                                class="absolute bottom-0 left-0"
                            />{/if}
                    </button>
                {/each}
            </div>
        </ScrollArea>
    {/if}
{/each}

<style>
    .part-cell {
        isolation: isolate;
    }
    .part-cell::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        background: url('/assets/flash/avatareditor/parts-highlight.png') center
            no-repeat;
        opacity: 0;
    }
    .part-cell:hover::before {
        opacity: 0.5;
    }
    .part-cell[aria-pressed='true']::before {
        opacity: 1;
    }
</style>
