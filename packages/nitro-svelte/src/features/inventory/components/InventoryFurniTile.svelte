<script lang="ts">
    import { FurnitureSpecialType } from '@nitrodevco/nitro-api';
    import GiftWrapImage from '#base/ui/room/GiftWrapImage.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';
    import { trading } from '#base/features/room/api';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import ItemTile from '#base/ui/surfaces/ItemTile.svelte';
    import InventoryPlaque from './InventoryPlaque.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { inventory } from '../inventory.state.svelte';
    import type { InventoryGroup } from '../inventoryGroup';
    import { topItem } from '../inventoryGroup';
    import { groupName } from '../inventoryLabels';
    const { group }: { group: InventoryGroup } = $props();
    const item = $derived(topItem(group));
    const furniture = $derived(
        group.isWallItem
            ? furniData.getWallItem(group.spriteId)
            : furniData.getFloorItem(group.spriteId),
    );
    const iconUrl = $derived(
        item
            ? furnitureIconUrl(
                  item.type,
                  group.spriteId,
                  item.stuffData.getLegacyString(),
                  furniture,
              )
            : undefined,
    );
    const selected = $derived(inventory.selectedGroup?.groupId === group.groupId);
    const unseen = $derived(inventory.isUnseenGroup(group));
    let pressed = false;
</script>

<button
    type="button"
    class="relative block size-[42px] cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2"
    aria-pressed={selected}
    aria-label={groupName(group)}
    onpointerdown={event => {
        if (event.button === 0) {
            inventory.select(group.groupId);
            pressed = true;
        }
    }}
    onpointerup={() => (pressed = false)}
    onpointercancel={() => (pressed = false)}
    onpointerleave={event => {
        if (pressed && event.buttons === 1 && !trading.active) inventory.place();
        pressed = false;
    }}
    onclick={event => {
        if (event.detail === 0) inventory.select(group.groupId);
    }}
    ondblclick={() => {
        if (trading.active) inventory.offerSelected();
        else inventory.place();
    }}
>
    <ItemTile
        size={42}
        count={group.items.length}
        {selected}
        tint={unseen ? '#9ccb65' : '#cacaca'}
    >
        {#if item && item.stuffData.uniqueNumber > 0}
            <img
                src="/assets/flash/inventory/unique_item_label_1.png"
                alt=""
                class="pixel-art pointer-events-none absolute top-[2px] left-[2px]"
            />
        {/if}
        {#if furniture && group.category === FurnitureSpecialType.Present && furniture.className === 'present_wrap'}
            <span class="grid size-[36px] place-items-center">
                <GiftWrapImage wrap={furniture} extras={group.extra} icon />
            </span>
        {:else if iconUrl}<img
                src={iconUrl}
                alt=""
                class="pixel-art relative max-w-none"
            />{/if}
        {#snippet countLabel(count)}
            <FlashLabel
                text={String(count)}
                textStyle="regular_advanced"
                onloadfont={loadFlashFont}
                color={0x2f6982}
                center
            />
        {/snippet}
    </ItemTile>
    {#if item}
        <InventoryPlaque
            rarity={item.stuffData.rarityLevel}
            serial={item.stuffData.uniqueNumber}
        />
        {#if item.isRented}
            {@const state = !item.hasRentPeriodStarted
                ? 'not_started'
                : item.secondsToExpiration <
                    (config.getNumber('purchase.rent.warning_duration_seconds') ??
                        172800)
                  ? 'ending'
                  : 'started'}
            <img
                src={'/assets/flash/inventory/inventory_thumb_rent_' + state + '.png'}
                class="pixel-art pointer-events-none absolute top-[5px] left-[5px]"
                alt=""
            />
        {/if}
    {/if}
</button>
