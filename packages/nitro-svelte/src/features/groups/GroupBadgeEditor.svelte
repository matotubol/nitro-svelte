<script lang="ts">
    import type { GuildBadgePart } from '@nitrodevco/nitro-api';
    import type { GuildEditorDataMessageType } from '@nitrodevco/nitro-packets';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import GroupBadge from './GroupBadge.svelte';
    import FlashScrollList from '#base/ui/controls/FlashScrollList.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import GroupColors from './GroupColors.svelte';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';

    const {
        editor,
        layers,
        onchange,
    }: {
        editor: GuildEditorDataMessageType;
        layers: GuildBadgePart[];
        onchange: (layers: GuildBadgePart[]) => void;
    } = $props();
    const layout = groupLayouts.badge_editor.regions,
        row = groupLayouts.badge_layer.regions;
    const symbolLabel = i18n.t('group.edit.badge.symbol', 'Symbol');
    const baseLabel = i18n.t('group.edit.badge.base', 'Base');
    const colorsLabel = i18n.t('group.edit.badge.colors', 'Colors');
    const positionLabel = i18n.t('group.edit.badge.position', 'Position');
    const pickerGrid =
        layout[
            'part_select/part_select_outer_border/part_select_inner_border/part_select_grid'
        ];
    const pickerRail =
        layout[
            'part_select/part_select_outer_border/part_select_inner_border/part_select_grid_scrollbar'
        ];
    const pickerWidth = pickerRail.absoluteX + pickerRail.width - pickerGrid.absoluteX;
    let picking = $state<number>();
    let hover = $state<number>();
    const definitions = $derived(picking === 0 ? editor.baseParts : editor.symbolParts);
    const active = $derived(picking === undefined ? undefined : layers.at(picking));
    const preview = $derived(
        picking !== undefined && active && hover !== undefined
            ? layers.with(picking, { ...active, partId: hover })
            : layers,
    );
    function patch(index: number, change: Partial<GuildBadgePart>) {
        const old = layers.at(index);
        if (old) onchange(layers.with(index, { ...old, ...change }));
    }
    function choose(partId: number) {
        if (picking !== undefined) patch(picking, { partId });
        picking = undefined;
        hover = undefined;
    }
</script>

{#snippet text(field: keyof typeof layout, label: string)}
    <FlashLabel
        {...layoutLabelProps(layout[field])}
        text={label}
        onloadfont={loadFlashFont}
    />
{/snippet}
{#snippet layerRow(index: number)}
    {@const part = layers.at(index)}
    {#if part}
        <div
            class="layer"
            style:width={groupLayouts.badge_layer.width + 'px'}
            style:height={groupLayouts.badge_layer.height + 'px'}
        >
            <Border
                variant={row.border.style}
                tint={row.border.color}
                class="size-full"
            />
            <Button
                family="buttonThick"
                variant={row['preview_container/part_button'].style}
                style={groupRegion(row['preview_container/part_button'])}
                aria-label={index === 0 ? baseLabel : symbolLabel + ' ' + index}
                onclick={() => {
                    picking = index;
                    hover = undefined;
                }}
                ><span class="sr-only">{index === 0 ? baseLabel : symbolLabel}</span
                ></Button
            >
            <div
                class="no-input"
                style={groupRegion(row['preview_container/part_preview'])}
            >
                {#if part.partId}<GroupBadge parts={[part]} symbol={index !== 0} />
                {:else}<img src="/assets/flash/groups/badge_part_add.png" alt="" />{/if}
            </div>
            {#if index !== 0}
                <div
                    class="positions"
                    style={groupRegion(row.position_container)}
                    role="group"
                    aria-label={positionLabel + ' ' + index}
                >
                    {#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as position (position)}
                        <button
                            type="button"
                            aria-label={positionLabel + ' ' + (position + 1)}
                            aria-pressed={part.position === position}
                            onclick={() => patch(index, { position })}
                        ></button>
                    {/each}
                </div>
            {/if}
            <div style={groupRegion(row.color_selector)}>
                <GroupColors
                    label={colorsLabel +
                        ' ' +
                        (index === 0 ? baseLabel : symbolLabel + ' ' + index)}
                    colors={editor.badgeColors}
                    value={part.colorId}
                    onchange={colorId => patch(index, { colorId })}
                />
            </div>
        </div>
    {/if}
{/snippet}
<div style={groupRegion(layout['guild_badge/guild_badge'])}>
    {@render text(
        'guild_badge/guild_badge',
        i18n.t('group.edit.badge.badge', 'Group Badge'),
    )}
</div>
<div style={groupRegion(layout['guild_badge/border'])}>
    <Border variant={layout['guild_badge/border'].style} class="size-full" />
</div>
<div style={groupRegion(layout['guild_badge/border/border1'])}>
    <Border
        variant={layout['guild_badge/border/border1'].style}
        tint={layout['guild_badge/border/border1'].color}
        class="size-full"
    />
</div>
<div style={groupRegion(layout['guild_badge/border/layer_0'])}>
    <GroupBadge parts={preview} />
</div>
{#if picking === undefined}
    <div style={groupRegion(layout['part_edit/part_edit_top_labels/label_symbol'])}>
        {@render text('part_edit/part_edit_top_labels/label_symbol', symbolLabel)}
    </div>
    <div style={groupRegion(layout['part_edit/part_edit_top_labels/label_position'])}>
        {@render text('part_edit/part_edit_top_labels/label_position', positionLabel)}
    </div>
    <div style={groupRegion(layout['part_edit/part_edit_top_labels/label_colors'])}>
        {@render text('part_edit/part_edit_top_labels/label_colors', colorsLabel)}
    </div>
    <div class="layer-list" style={groupRegion(layout['part_edit/part_edit_list'])}>
        {#each [4, 3, 2, 1] as index (index)}{@render layerRow(index)}{/each}
        <div
            class="base-label"
            style:height={layout['part_edit/part_edit_list/container1'].height + 'px'}
        >
            {@render text('part_edit/part_edit_list/container1/label_base', baseLabel)}
        </div>
        {@render layerRow(0)}
    </div>
{:else if active}
    <div style={groupRegion(layout['part_select/part_edit_top_labels/label_symbol'])}>
        {@render text(
            'part_select/part_edit_top_labels/label_symbol',
            i18n.t('group.edit.badge.pick.symbol', 'Pick a symbol'),
        )}
    </div>
    <div style={groupRegion(layout['part_select/part_select_outer_border'])}>
        <Border
            variant={layout['part_select/part_select_outer_border'].style}
            tint={layout['part_select/part_select_outer_border'].color}
            class="size-full"
        />
    </div>
    <div
        style={groupRegion(
            layout['part_select/part_select_outer_border/part_select_inner_border'],
        )}
    >
        <Border
            variant={layout[
                'part_select/part_select_outer_border/part_select_inner_border'
            ].style}
            class="size-full"
        />
    </div>
    <FlashScrollList
        variant={pickerRail.style}
        aria-label={i18n.t('group.edit.badge.pick.symbol', 'Pick a symbol')}
        style={groupRegion({ ...pickerGrid, width: pickerWidth })}
    >
        <div class="part-picker" style:width={pickerGrid.width + 'px'}>
            {#each picking === 0 ? definitions : [{ partId: 0, fileName: '', maskFileName: '' }, ...definitions] as item (item.partId)}
                <button
                    type="button"
                    title={item.fileName || 'Empty'}
                    aria-label={item.fileName || 'Empty symbol'}
                    aria-pressed={item.partId === active.partId}
                    onpointerenter={() => (hover = item.partId)}
                    onfocus={() => (hover = item.partId)}
                    onclick={() => choose(item.partId)}
                >
                    <div class="tile-skin">
                        <Border
                            variant={groupLayouts.badge_part_item.regions.background
                                .style}
                            tint={groupLayouts.badge_part_item.regions.background.color}
                            hoverTint="#d8d6c9"
                            class="size-full"
                        />
                    </div>
                    {#if item.partId}<GroupBadge
                            parts={[{ ...active, partId: item.partId }]}
                            symbol={picking !== 0}
                        />
                    {:else}<img
                            src="/assets/flash/groups/badge_part_empty.png"
                            alt=""
                        />{/if}
                </button>
            {/each}
        </div>
    </FlashScrollList>
{/if}

<style>
    .no-input {
        pointer-events: none;
    }
    .layer-list {
        display: flex;
        flex-direction: column;
        align-items: start;
        gap: 2px;
    }
    .layer {
        position: relative;
        flex: none;
    }
    .positions {
        display: grid;
        grid-template-columns: repeat(3, 14px);
        grid-template-rows: repeat(3, 14px);
        padding: 1px;
        background: url('/assets/flash/groups/position_grid.png') no-repeat;
        image-rendering: var(--ui-image-rendering);
    }
    .positions button {
        border: 0;
        padding: 0;
        cursor: pointer;
    }
    .positions button[aria-pressed='true'] {
        background: url('/assets/flash/groups/position_picker.png') left top no-repeat;
    }
    .part-picker {
        display: grid;
        grid-template-columns: repeat(5, 41px);
        grid-auto-rows: 41px;
        gap: 2px;
        align-content: start;
    }
    .part-picker button {
        position: relative;
        padding: 0;
        cursor: pointer;
        background: transparent;
        isolation: isolate;
        border: 0;
    }
    .tile-skin {
        position: absolute;
        inset: 0;
        z-index: -1;
    }
    .part-picker button:is(:hover, :focus-visible) :global(.border-hover-skin) {
        opacity: 1;
    }
    .part-picker button[aria-pressed='true']::after {
        content: '';
        position: absolute;
        inset: 0;
        background: url('/assets/flash/groups/badge_part_picker.png') center;
    }
    .base-label {
        display: flex;
        align-items: center;
        flex: none;
    }
</style>
