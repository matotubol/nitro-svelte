<script lang="ts">
    import { furniData } from '#base/core/furniData.state.svelte';
    import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';
    import Tooltip from '#base/ui/Tooltip.svelte';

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
        class="tile"
        class:selected={isSelected}
        class:unseen={group.hasUnseenItems}
        aria-pressed={isSelected}
        aria-label={groupName(group)}
        onclick={() => inventory.select(group.groupId)}
    >
        {#if iconUrl}
            <img src={iconUrl} alt="" />
        {/if}

        {#if group.items.length > 1}
            <span class="count">{group.items.length}</span>
        {/if}
    </button>
</Tooltip>

<style>
    .tile {
        position: relative;
        display: grid;
        width: 42px;
        height: 42px;
        padding: 0;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.06);
        cursor: pointer;
        place-items: center;
        overflow: hidden;
    }

    .tile:hover {
        background: rgb(255 255 255 / 0.14);
    }

    /* `updateBackgroundVisual` paints the stack green while it holds something the
       player has not seen yet; the dark panel here takes a tint instead of the flat
       0x9CCB65 fill, which would swallow the artwork */
    .tile.unseen {
        border-color: rgb(156 203 101 / 0.7);
        background: rgb(156 203 101 / 0.22);
    }

    .tile.selected {
        border-color: #63c5e9;
        background: rgb(99 197 233 / 0.18);
    }

    .tile:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: -2px;
    }

    .tile img {
        max-width: 40px;
        max-height: 40px;
        image-rendering: pixelated;
    }

    .count {
        position: absolute;
        top: 1px;
        right: 2px;
        color: #ffffff;
        font-size: 9px;
        font-weight: 700;
        line-height: 1;
        text-shadow: 0 1px 0 rgb(0 0 0 / 0.9);
    }
</style>
