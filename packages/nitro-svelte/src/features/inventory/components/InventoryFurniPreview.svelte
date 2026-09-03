<script lang="ts">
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

<div class="preview">
    {#if group}
        <div class="artwork">
            {#if iconUrl}
                <img src={iconUrl} alt="" />
            {/if}
        </div>

        <span class="name">{groupName(group)}</span>

        {#if description}
            <span class="description">{description}</span>
        {/if}

        {#if rarity}
            <span class="rarity">{rarity}</span>
        {/if}

        <div class="spacer"></div>

        {#if canStepPhotos}
            <button
                type="button"
                class="nitro-button"
                onclick={() => inventory.showNextItem()}
            >
                {i18n.t('inventory.furni.next', 'Next photo')}
            </button>
        {/if}

        {#if hint}
            <span class="hint">{hint}</span>
        {/if}

        <button
            type="button"
            class="nitro-button nitro-button-primary"
            disabled={!inventory.canPlace}
            onclick={() => inventory.place()}
        >
            {i18n.t('inventory.furni.placetoroom', 'Place in room')}
        </button>
    {:else}
        <span class="empty">
            {i18n.t('inventory.furni.select.info', 'Select an item to see it here')}
        </span>
    {/if}
</div>

<style>
    .preview {
        display: flex;
        width: 180px;
        min-height: 0;
        flex: 0 0 auto;
        flex-direction: column;
        gap: 4px;
        padding: 6px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.25);
    }

    /* `furni_preview_widget` is a fixed 170x130 box the artwork sits inside, not a
       stretched pane — the rows under it keep their own heights whatever it holds */
    .artwork {
        display: grid;
        height: 130px;
        flex: 0 0 auto;
        place-items: center;
        overflow: hidden;
    }

    .artwork img {
        max-width: 100%;
        max-height: 100%;
        image-rendering: pixelated;
        transform: scale(1.5);
        transform-origin: center;
    }

    .name {
        flex: 0 0 auto;
        overflow: hidden;
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .description {
        min-height: 0;
        /* `word_wrap = true` over the XML's 30-to-45 band: two to three lines of 15 */
        max-height: 45px;
        flex: 0 1 auto;
        color: rgb(255 255 255 / 0.7);
        font-size: 11px;
        line-height: 15px;
        overflow: hidden;
    }

    .rarity {
        flex: 0 0 auto;
        color: #ffb11b;
        font-size: 10px;
    }

    .spacer {
        flex: 1 1 auto;
    }

    .hint {
        flex: 0 0 auto;
        color: rgb(255 255 255 / 0.5);
        font-size: 10px;
        line-height: 13px;
    }

    .empty {
        margin: auto;
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
        text-align: center;
    }
</style>
