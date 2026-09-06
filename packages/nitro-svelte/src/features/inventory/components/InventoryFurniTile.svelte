<script lang="ts">
    import { furniData } from '#base/core/furniData.state.svelte';
    import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';
    import Border from '#base/ui/surfaces/Border.svelte';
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
        <Border
            variant={5}
            tint={group.hasUnseenItems ? '#9ccb65' : '#cacaca'}
            class="absolute top-px left-px grid size-[40px] place-items-center overflow-hidden"
        >
            {#if iconUrl}<img
                    src={iconUrl}
                    alt=""
                    class="max-h-none max-w-none [image-rendering:pixelated]"
                />{/if}
        </Border>
        {#if group.items.length > 1}
            <span
                class="absolute top-[3px] right-[2px] border border-[#2f6982] bg-white px-px text-[10px] leading-[12px] text-[#2f6982]"
                >{group.items.length}</span
            >
        {/if}
        {#if isSelected}
            <img
                src="/assets/images/layouts/inventory_thumb_selected_outline.png"
                alt=""
                class="pointer-events-none absolute inset-0 size-[42px] [image-rendering:pixelated]"
            />
        {/if}
    </button>
</Tooltip>
