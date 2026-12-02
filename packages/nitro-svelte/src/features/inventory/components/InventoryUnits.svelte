<script lang="ts">
    import { PetType } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Select from '#base/ui/controls/Select.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ItemTile from '#base/ui/surfaces/ItemTile.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import InventorySearchField from './InventorySearchField.svelte';
    import InventoryUnitImage from './InventoryUnitImage.svelte';
    import { inventoryUnseen } from '../inventoryUnseen.state.svelte';
    import { inventoryPages as pages } from '../layouts/inventoryPages.generated';
    import {
        inventoryUnits as units,
        type InventoryUnit,
        type UnitTab,
    } from '../inventoryUnits.state.svelte';
    const { tab }: { tab: UnitTab } = $props();
    const panel = $derived(pages[tab]);
    const r = $derived(panel.regions);
    const items: readonly InventoryUnit[] = $derived(
        tab === 'pets' ? units.visiblePets : units.bots.items,
    );
    const selected = $derived(
        items.find(unit => unit.id === units[tab].selectedId) ?? items.at(0),
    );
    const name = $derived(
        tab === 'pets'
            ? pages.pets.regions['preview_container/preview_text']
            : pages.bots.regions['preview_container/bot_name'],
    );
    const description = $derived(
        tab === 'pets'
            ? pages.pets.regions['preview_container/preview_description']
            : pages.bots.regions['preview_container/bot_description'],
    );
    const petTypeName = (id: number) => i18n.t('pet.type.' + id);
    let pressed: number | undefined;
    let draft = $derived(units.search);
</script>

{#snippet option(label: string)}<FlashLabel
        text={label}
        textStyle="u_regular"
        onloadfont={loadFlashFont}
    />{/snippet}
{#if tab === 'pets'}
    {@const fields = pages.pets.regions}
    {@const options = fields.options_container}
    <div style={regionStyle(panel, options)}>
        <Border variant={3} tint={options.color} class="size-full">
            <InventorySearchField
                bind:value={draft}
                onchange={value => (units.search = value)}
            />
            <div
                style={regionStyle(options, fields['options_container/filter.options'])}
            >
                <Select
                    label={i18n.t('inventory.pets.filter.type.all', 'All types')}
                    value={units.selectedType}
                    options={[-1, ...units.types].map(value => ({
                        value,
                        label:
                            value === -1
                                ? i18n.t('inventory.pets.filter.type.all', 'All types')
                                : petTypeName(value),
                    }))}
                    onchange={(value: number) => {
                        units.search = draft;
                        units.setType(value);
                    }}
                    labelContent={option}
                />
            </div>
        </Border>
    </div>
    <div style={regionStyle(panel, fields['filter.rarity'])}>
        <Select
            label={i18n.t('inventory.pets.filter.rarity.all', 'All rarities')}
            value={units.selectedRarity}
            disabled={units.selectedType !== PetType.MONSTERPLANT}
            options={[-1, ...units.rarities].map(value => ({
                value,
                label:
                    value === -1
                        ? i18n.t('inventory.pets.filter.rarity.all', 'All rarities')
                        : String(value),
            }))}
            onchange={(value: number) => {
                units.search = draft;
                units.setRarity(value);
            }}
            labelContent={option}
        />
    </div>
{/if}
<div style={regionStyle(panel, r.grid)}>
    <ScrollArea
        variant={3}
        class="size-full overflow-x-hidden"
        aria-label={i18n.t(
            tab === 'pets' ? 'inventory.furni.tab.pets' : 'inventory.bots',
        )}
    >
        <div
            class="grid grid-cols-[repeat(auto-fill,42px)] content-start"
            style:gap={r.grid.variables.spacing + 'px'}
        >
            {#each items as unit (unit.id)}
                <button
                    type="button"
                    class="relative size-[42px] cursor-pointer p-0"
                    aria-label={unit.name}
                    aria-pressed={selected?.id === unit.id}
                    onpointerdown={event => {
                        if (event.button === 0) {
                            units[tab].selectedId = unit.id;
                            pressed = unit.id;
                        }
                    }}
                    onpointerup={() => (pressed = undefined)}
                    onpointercancel={() => (pressed = undefined)}
                    onpointerleave={event => {
                        if (pressed === unit.id && event.buttons === 1)
                            units.place(unit, true);
                        pressed = undefined;
                    }}
                    onclick={() => (units[tab].selectedId = unit.id)}
                >
                    <ItemTile
                        selected={selected?.id === unit.id}
                        tint={inventoryUnseen.has(tab, unit.id) ? '#9ccb65' : '#cccccc'}
                        ><InventoryUnitImage {unit} thumbnail /></ItemTile
                    >
                </button>
            {/each}
        </div>
    </ScrollArea>
</div>
{#if selected}
    {@const unit = selected}
    {@const preview = r.preview_container}
    {@const place = r['preview_container/place_button']}
    <div style={regionStyle(panel, preview)}>
        <div style={regionStyle(preview, name)}>
            <FlashLabel
                text={selected.name}
                {...layoutLabelProps(name)}
                inline
                autoSizeField
                topAligned
                onloadfont={loadFlashFont}
            />
        </div>
        <button
            type="button"
            class="cursor-pointer p-0"
            style={regionStyle(preview, r['preview_container/preview_image'])}
            aria-label={i18n.t(place.caption)}
            disabled={!units.canPlace(selected)}
            onpointerdown={event => {
                if (event.button === 0) units.place(unit);
            }}
            onclick={event => {
                if (event.detail === 0) units.place(unit);
            }}
        >
            <InventoryUnitImage unit={selected} />
        </button>
        <div style={regionStyle(preview, description)} class="overflow-hidden">
            <FlashLabel
                text={selected.kind === 'pet'
                    ? petTypeName(selected.typeId)
                    : selected.motto}
                {...layoutLabelProps(description)}
                topAligned
                onloadfont={loadFlashFont}
            />
        </div>
        <div style={regionStyle(preview, place)}>
            <Button
                variant={3}
                class="size-full"
                disabled={!units.canPlace(selected)}
                onclick={() => units.place(unit)}
                ><FlashLabel
                    text={i18n.t(place.caption)}
                    {...layoutLabelProps(place)}
                    center
                    onloadfont={loadFlashFont}
                /></Button
            >
        </div>
    </div>
{/if}
