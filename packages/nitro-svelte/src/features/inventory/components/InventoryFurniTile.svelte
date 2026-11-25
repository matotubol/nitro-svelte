<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import ItemTile from '#base/ui/surfaces/ItemTile.svelte';
    import Tooltip from '#base/ui/overlays/Tooltip.svelte';

    import { inventory } from '../inventory.state.svelte';
    import type { InventoryGroup } from '../inventoryGroup';
    import { topItem } from '../inventoryGroup';
    import { groupName } from '../inventoryLabels';

    /*
     * `inventory_thumb.xml`: a 42px cell whose artwork box is inset by 1, with the stack
     * count pinned top-right. Selection lays a frame over the tile rather than repainting
     * it, so a marked-unseen stack stays visibly unseen while it is the selected one.
     */
    type Props = {
        group: InventoryGroup;
    };

    const { group }: Props = $props();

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

    const isSelected = $derived(inventory.selectedGroupId === group.groupId);
</script>

<Tooltip text={groupName(group)}>
    <button
        type="button"
        class="relative block size-[42px] cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2"
        aria-pressed={isSelected}
        aria-label={groupName(group)}
        onclick={() => inventory.select(group.groupId)}
    >
        <ItemTile
            size={42}
            {iconUrl}
            count={group.items.length}
            selected={isSelected}
            tint={group.hasUnseenItems ? '#9ccb65' : '#cacaca'}
        >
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
    </button>
</Tooltip>
