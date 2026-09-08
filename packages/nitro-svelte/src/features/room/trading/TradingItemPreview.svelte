<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { renderFurnitureSnapshot } from '#base/runtime/stage/furnitureSnapshot';
    import type { TradeFurniture } from './tradingModel';

    const { item, icon }: { item: TradeFurniture; icon?: string } = $props();
    let image = $state<string>();
    $effect(() => {
        const furniture = item.isWallItem
            ? furniData.getWallItem(item.spriteId)
            : furniData.getFloorItem(item.spriteId);
        image = undefined;
        if (!furniture) return;
        let disposed = false;
        // One static full furniture image on hover; late results cannot replace another item.
        void Promise.resolve()
            .then(() =>
                renderFurnitureSnapshot({
                    type: furniture.className,
                    category: item.isWallItem
                        ? RoomObjectCategoryEnum.Wall
                        : RoomObjectCategoryEnum.Floor,
                    value: item.stuffData.getLegacyString(),
                    objectData: item.stuffData,
                    scale: 64,
                    direction: 2,
                    extras: item.extra,
                }),
            )
            .then(result => {
                if (!disposed) image = result?.url;
            })
            .catch(() => {});
        return () => {
            disposed = true;
        };
    });
</script>

{#if image || icon}
    <span class="mx-auto block max-h-[200px] w-fit max-w-[180px] overflow-hidden">
        <img
            src={image ?? icon}
            alt=""
            class="block max-h-none max-w-none [image-rendering:pixelated]"
        />
    </span>
{/if}
{#if item.stuffData.isUnique}
    <span class="block font-bold"
        >LTD {item.stuffData.uniqueNumber} / {item.stuffData.uniqueSeries}</span
    >
{/if}
