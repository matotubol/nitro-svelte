<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { room, trading } from '#base/features/room/api';
    import ProductRoomPreview from '#base/ui/room/ProductRoomPreview.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { inventoryPreviewContent } from '../inventoryPreview';
    import { inventoryLayout as layout } from '../layouts/inventoryLayout';
    import { inventory } from '../inventory.state.svelte';
    import {
        groupDescription,
        groupName,
        photoCaption,
        rarityLabel,
        rentalLabel,
    } from '../inventoryLabels';
    import { isDecorationItem } from '../inventoryPlacement';
    import InventoryFurniFlags from './InventoryFurniFlags.svelte';
    import InventoryPlaque from './InventoryPlaque.svelte';
    import { TimerBag } from '#base/lib/TimerBag';

    const group = $derived(inventory.selectedGroup);
    const item = $derived(inventory.previewItem);
    const windowFurni = $derived(
        Object.values(furniData.wallItems).find(
            entry => entry.className === 'window_double_default',
        ),
    );
    const content = $derived(
        inventoryPreviewContent(item, room.stage?.planeTypes, windowFurni?.id),
    );
    const r = layout.regions;
    const description = $derived(
        inventory.isPhotoGroup ? photoCaption(item) : groupDescription(group),
    );
    let now = $state(Date.now());
    const extra = $derived(item?.isRented ? rentalLabel(item, now) : rarityLabel(item));
    $effect(() => {
        if (!item?.rentExpiresAt) return;
        const timers = new TimerBag();
        now = Date.now();
        timers.interval(() => {
            now = Date.now();
        }, 1000);
        return () => timers.disposeAll();
    });
    const canStep = $derived(inventory.isPhotoGroup && (group?.items.length ?? 0) > 1);
    let quantity = $state(1);
</script>

{#snippet label(text: string)}
    <FlashLabel
        {text}
        textStyle="button_shiny_regular"
        onloadfont={loadFlashFont}
        center
    />
{/snippet}
{#if group && item}
    {@const selectedItem = item}
    {#if content}
        <div
            style={regionStyle(r.preview_container, r.furni_preview_widget)}
            class="overflow-hidden"
        >
            <ProductRoomPreview {content} label={groupName(group)} controls={false} />
        </div>
        <button
            type="button"
            style={regionStyle(r.preview_container, r.furni_preview_region)}
            class="bg-transparent"
            aria-label={i18n.t('inventory.furni.placetoroom')}
            disabled={!inventory.canAttemptPlacement}
            onpointerdown={event => {
                if (event.button === 0 && !isDecorationItem(selectedItem))
                    inventory.place();
            }}
            onclick={event => {
                if (event.detail === 0 || isDecorationItem(selectedItem))
                    inventory.place();
            }}
        ></button>
    {/if}
    <InventoryFurniFlags {group} />
    <InventoryPlaque
        preview
        serial={item.stuffData.uniqueNumber}
        series={item.stuffData.uniqueSeries}
        rarity={item.stuffData.rarityLevel}
    />
    {#if canStep}
        <div style={regionStyle(r.preview_container, r.nextItemButton)}>
            <Button
                variant={3}
                class="size-full"
                onclick={() => inventory.showNextItem()}
                >{@render label(i18n.t('inventory.furni.next'))}</Button
            >
        </div>
    {/if}
    <div
        class="absolute bottom-[2px] left-0 flex flex-col items-start gap-px"
        style:width={r.preview_element_list.width + 'px'}
    >
        <FlashLabel
            text={groupName(group)}
            textStyle="u_bold"
            onloadfont={loadFlashFont}
            class="w-full"
            topAligned
            wrap="font"
        />
        {#if description}<FlashLabel
                text={description}
                textStyle="u_regular"
                onloadfont={loadFlashFont}
                class="w-full"
                topAligned
                wrap="font"
            />{/if}
        {#if extra}<FlashLabel
                text={extra}
                textStyle="u_regular"
                onloadfont={loadFlashFont}
                class="w-full"
                topAligned
                wrap="font"
            />{/if}
        <div style:height={r.spacer.height + 'px'}></div>
        {#if !trading.active}
            <Button
                variant={3}
                style={'width:' +
                    r.placeinroom_btn.width +
                    'px;height:' +
                    r.placeinroom_btn.height +
                    'px'}
                disabled={!inventory.canAttemptPlacement}
                onclick={() => inventory.place()}
                >{@render label(i18n.t('inventory.furni.placetoroom'))}</Button
            >
        {/if}
        {#if item.flatId > 0}
            <Button
                variant={3}
                style={'width:' +
                    r.goto_room_btn.width +
                    'px;height:' +
                    r.goto_room_btn.height +
                    'px'}
                onclick={() => room.enter(selectedItem.flatId)}
                >{@render label(i18n.t('inventory.furni.gotoroom'))}</Button
            >
        {/if}
        {#if trading.active && inventory.tradeableSelection.length}
            <input
                type="number"
                min="1"
                max={inventory.isPhotoGroup ? 1 : inventory.tradeableSelection.length}
                bind:value={quantity}
                aria-label={i18n.t('inventory.trading.quantity', 'Quantity to offer')}
                class="border border-black/50 bg-white px-1"
                style:width={r.offertotrade_cnt.width + 'px'}
                style:height={r.offertotrade_cnt.height + 'px'}
            />
            <Button
                variant={3}
                style={'width:' +
                    r.offertotrade_btn.width +
                    'px;height:' +
                    r.offertotrade_btn.height +
                    'px'}
                disabled={!trading.canEdit ||
                    !quantity ||
                    !Number.isSafeInteger(quantity) ||
                    quantity < 1 ||
                    quantity > inventory.tradeableSelection.length ||
                    (inventory.isPhotoGroup &&
                        (quantity !== 1 ||
                            !inventory.tradeableSelection.some(
                                candidate => candidate.itemId === selectedItem.itemId,
                            )))}
                onclick={() => inventory.offerSelected(quantity)}
                >{@render label(i18n.t('inventory.trading.offer'))}</Button
            >
        {/if}
    </div>
{/if}
