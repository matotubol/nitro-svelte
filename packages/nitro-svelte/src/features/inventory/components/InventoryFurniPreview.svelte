<script lang="ts">
    import Button from '#base/ui/controls/Button.svelte';
    import { furniData } from '#base/core/furniData.state.svelte';
    import { i18n } from '#base/core/i18n.state.svelte';
    import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';

    import { inventory } from '../inventory.state.svelte';
    import {
        groupDescription,
        groupName,
        photoCaption,
        placementHint,
        rarityLabel,
    } from '../inventoryLabels';

    /*
     * `preview_container`: the selected stack, its name, its description and the button
     * that hands it to the room mover.
     *
     * The flash client draws this pane as a live 7x7 preview room (`room_previewer` at
     * `preview_container/furni_preview_widget`). nitro-renderer's PreviewerService is the
     * port of that machinery and is not wired to a view yet — the catalog's product pane
     * stands on the same footing. When it lands it replaces the artwork block below and
     * nothing else here changes.
     */
    const group = $derived(inventory.selectedGroup);
    const item = $derived(inventory.previewItem);

    const furniture = $derived(
        group
            ? group.isWallItem
                ? furniData.getWallItem(group.spriteId)
                : furniData.getFloorItem(group.spriteId)
            : undefined,
    );

    const iconUrl = $derived(
        group && item
            ? furnitureIconUrl(
                  item.type,
                  group.spriteId,
                  item.stuffData.getLegacyString(),
                  furniture,
              )
            : undefined,
    );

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
</script>

<div class="relative h-full w-full text-[12px] text-black">
    {#if group}
        <div
            class="absolute top-0 left-[5px] grid h-[130px] w-[170px] place-items-center overflow-hidden"
        >
            {#if iconUrl}<img
                    src={iconUrl}
                    alt=""
                    class="max-h-none max-w-none [image-rendering:pixelated]"
                />{/if}
        </div>
        <!-- The AS3 list removes unavailable actions and keeps its bottom edge at y235. -->
        <div class="absolute bottom-[2px] left-0 flex w-[180px] flex-col gap-px">
            <strong class="min-h-[17px] leading-[17px]">{groupName(group)}</strong>
            {#if description}<span class="max-h-[45px] overflow-hidden leading-[15px]"
                    >{description}</span
                >{/if}
            {#if rarity}<span class="leading-[17px]">{rarity}</span>{/if}
            <div class="h-[12px]"></div>
            {#if canStepPhotos}
                <Button
                    variant={3}
                    class="h-[23px]"
                    onclick={() => inventory.showNextItem()}
                    >{i18n.t('inventory.furni.next', 'Next photo')}</Button
                >
            {/if}
            {#if hint}<span class="text-[10px] leading-[13px]">{hint}</span>{/if}
            <Button
                variant={3}
                class="h-[22px] w-[180px]"
                disabled={!inventory.canPlace}
                onclick={() => inventory.place()}
            >
                {i18n.t('inventory.furni.placetoroom', 'Place in room')}
            </Button>
        </div>
    {:else}
        <div class="grid h-full place-items-center text-center text-[11px]">
            {i18n.t('inventory.furni.select.info', 'Select an item to see it here')}
        </div>
    {/if}
</div>
