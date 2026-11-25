<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { room, trading } from '#base/features/room/api';
    import ProductRoomPreview from '#base/ui/room/ProductRoomPreview.svelte';
    import { inventoryPreviewContent } from '../inventoryPreview';
    import { inventoryLayout } from '../layouts/inventoryLayout';

    import { inventory } from '../inventory.state.svelte';
    import {
        groupDescription,
        groupName,
        photoCaption,
        placementHint,
        rarityLabel,
    } from '../inventoryLabels';

    const group = $derived(inventory.selectedGroup);
    const item = $derived(inventory.previewItem);

    const landscapeWindow = $derived(
        Object.values(furniData.wallItems).find(
            entry => entry.className === 'ads_twi_windw',
        ),
    );
    const content = $derived(
        inventoryPreviewContent(item, room.stage?.planeTypes, landscapeWindow?.id),
    );
    const previewRegion = inventoryLayout.regions.furni_preview_widget;

    // a photo shows the caption it was taken with; every other item its furni line's
    const description = $derived(
        inventory.isPhotoGroup ? photoCaption(item) : groupDescription(group),
    );

    const rarity = $derived(rarityLabel(item));

    /*
     * `showNextPreviewItem` only earns its place on a stack whose entries actually
     * differ — a photo stack. One photo has nothing to step to.
     */
    const canStepPhotos = $derived(
        inventory.isPhotoGroup && (group?.items.length ?? 0) > 1,
    );

    const hint = $derived(placementHint(inventory.placementError));
    let quantity = $state(1);
</script>

<div class="relative h-full w-full text-[12px] text-black">
    <div
        class="absolute overflow-hidden"
        class:invisible={!content}
        aria-hidden={!content}
        style:left="{previewRegion.x}px"
        style:top="{previewRegion.y}px"
        style:width="{previewRegion.width}px"
        style:height="{previewRegion.height}px"
    >
        <ProductRoomPreview {content} label={groupName(group)} controls={false} />
    </div>
    {#if group}
        <!-- The AS3 list removes unavailable actions and keeps its bottom edge at y235. -->
        <div class="absolute bottom-[2px] left-0 flex w-[180px] flex-col gap-px">
            <strong class="min-h-[17px]"
                ><FlashLabel
                    text={groupName(group)}
                    textStyle="u_bold"
                    onloadfont={loadFlashFont}
                    wrap={17}
                /></strong
            >
            {#if description}<FlashLabel
                    text={description}
                    textStyle="u_regular"
                    onloadfont={loadFlashFont}
                    wrap={15}
                    maxLines={3}
                />{/if}
            {#if rarity}<FlashLabel
                    text={rarity}
                    textStyle="u_regular"
                    onloadfont={loadFlashFont}
                    wrap={17}
                />{/if}
            <div class="h-[12px]"></div>
            {#if canStepPhotos}
                <Button
                    variant={3}
                    class="h-[23px]"
                    onclick={() => inventory.showNextItem()}
                >
                    <FlashLabel
                        text={i18n.t('inventory.furni.next', 'Next photo')}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        center
                        truncate
                    />
                </Button>
            {/if}
            {#if trading.active}
                <div class="flex flex-col items-start gap-px">
                    <input
                        type="number"
                        min="1"
                        max={inventory.isPhotoGroup
                            ? 1
                            : inventory.tradeableSelection.length}
                        bind:value={quantity}
                        aria-label={i18n.t(
                            'inventory.trading.quantity',
                            'Quantity to offer',
                        )}
                        class="h-[19px] w-[50px] border border-black/50 bg-white px-1"
                    />
                    <Button
                        variant={3}
                        class="h-[22px] min-w-[60px]"
                        disabled={!trading.canEdit ||
                            !quantity ||
                            !Number.isSafeInteger(quantity) ||
                            quantity < 1 ||
                            (inventory.isPhotoGroup && quantity !== 1) ||
                            quantity > inventory.tradeableSelection.length ||
                            (inventory.isPhotoGroup &&
                                !inventory.tradeableSelection.some(
                                    candidate => candidate.itemId === item?.itemId,
                                ))}
                        onclick={() => inventory.offerSelected(quantity)}
                    >
                        <FlashLabel
                            text={i18n.t('inventory.trading.offer', 'Offer')}
                            textStyle="u_regular"
                            onloadfont={loadFlashFont}
                            center
                            truncate
                        />
                    </Button>
                </div>
            {:else}
                {#if hint}<FlashLabel
                        text={hint}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        class="text-[10px]"
                        size={10}
                        wrap={13}
                    />{/if}
                <Button
                    variant={3}
                    class="h-[22px] w-[180px]"
                    disabled={!inventory.canPlace}
                    onclick={() => inventory.place()}
                >
                    <FlashLabel
                        text={i18n.t('inventory.furni.placetoroom', 'Place in room')}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        center
                        truncate
                    />
                </Button>
            {/if}
        </div>
    {:else}
        <div class="grid h-full place-items-center text-center text-[11px]">
            <FlashLabel
                text={i18n.t(
                    'inventory.furni.select.info',
                    'Select an item to see it here',
                )}
                textStyle="u_regular"
                onloadfont={loadFlashFont}
                class="w-full"
                size={11}
                wrap={14}
                center
            />
        </div>
    {/if}
</div>
