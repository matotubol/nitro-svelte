<script lang="ts">
    import {
        AvatarGenderType,
        FurnitureTypeEnum,
        RoomObjectCategoryEnum,
    } from '@nitrodevco/nitro-api';
    import { user } from '#base/features/user/api';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';
    import { renderFurnitureSnapshot } from '#base/runtime/stage/furnitureSnapshot';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import RoomObjectAnchor from '#base/ui/room/RoomObjectAnchor.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import { room } from './room.state.svelte';
    import { roomPresent } from './roomPresent.state.svelte';

    const card = $derived(roomPresent.card);
    const prize = $derived(roomPresent.prize);
    const sender = $derived(card?.sender ?? roomPresent.sender?.name);
    const figure = $derived(card?.figure ?? roomPresent.sender?.figure);
    const canOpen = $derived(
        card && card.ownerId > 0 && card.ownerId === user.userId && !room.isSpectator,
    );
    const data = $derived(
        prize?.itemType === FurnitureTypeEnum.Wall
            ? furniData.getWallItem(prize.classId)
            : prize?.itemType === FurnitureTypeEnum.Floor
              ? furniData.getFloorItem(prize.classId)
              : undefined,
    );
    const surface = $derived(
        data &&
            prize?.itemType === FurnitureTypeEnum.Wall &&
            ['floor', 'landscape', 'wallpaper'].includes(data.className),
    );
    const name = $derived(
        !prize
            ? ''
            : surface && data
              ? i18n.t(
                    'inventory.furni.item.' + data.className + '.name',
                    data.localizedName,
                )
              : furniData.getProductData(prize.productCode)?.name ||
                data?.localizedName ||
                (prize.itemType === FurnitureTypeEnum.Effect
                    ? i18n.t('fx_' + prize.classId)
                    : prize.productCode),
    );
    const placeable = $derived(
        prize &&
            !surface &&
            prize.placedItemId > 0 &&
            (prize.placedItemType === FurnitureTypeEnum.Floor ||
                prize.placedItemType === FurnitureTypeEnum.Wall),
    );
    const icon = $derived.by(() => {
        if (!prize) return;
        if (surface && data)
            return '/assets/flash/gift/packagecard_icon_' + data.className + '.png';
        const type = [
            FurnitureTypeEnum.Floor,
            FurnitureTypeEnum.Wall,
            FurnitureTypeEnum.Effect,
        ].find(type => type === prize.itemType);
        if (type)
            return furnitureIconUrl(
                type,
                prize.classId,
                data?.className === 'poster'
                    ? prize.productCode.replace(/^poster/, '')
                    : '',
                data,
            );
    });
    const rendering = $derived(
        data && prize?.itemType === FurnitureTypeEnum.Floor
            ? renderFurnitureSnapshot({
                  type: data.className,
                  value: String(data.colorIndex),
                  category: RoomObjectCategoryEnum.Floor,
                  direction: 90,
                  scale: 64,
              })
            : undefined,
    );
</script>

{#snippet buttonText(text: string, green = false)}
    <FlashLabel
        {text}
        textStyle={green ? 'button_shiny_bold' : 'button_shiny_regular'}
        color={green ? 0xffffff : undefined}
        onloadfont={loadFlashFont}
        center
    />
{/snippet}
{#snippet returnGiftLabel()}
    {@render buttonText(
        i18n.t('widget.furni.present.give_gift', undefined, { name: sender ?? '' }),
        !!prize,
    )}
{/snippet}
{#snippet rewardImage(url?: string)}
    {#if url}<img
            class="prize pixel-art max-h-full max-w-full object-contain"
            src={url}
            alt=""
        />{/if}
{/snippet}
{#each roomPresent.opening as objectId (objectId)}
    <RoomObjectAnchor category={RoomObjectCategoryEnum.Floor} {objectId}>
        <span class="sparkles" aria-hidden="true"></span>
    </RoomObjectAnchor>
{/each}
{#if card || prize}
    <ModalDialog
        title={sender
            ? i18n.t('widget.furni.present.window.title_from', undefined, {
                  name: sender,
              })
            : i18n.t('widget.furni.present.window.title')}
        onclose={() => roomPresent.close()}
        variant={3}
        width={card ? 334 : 342}
        contentInsets={{ top: 32, horizontal: card ? 4 : 3, bottom: 7 }}
        draggable
    >
        {#if card}
            <div
                class="mx-auto flex w-[326px] flex-col items-center gap-[10px] bg-[#e9e9e9] py-[10px]"
            >
                <div
                    class="relative h-[149px] w-[306px] bg-[url('/assets/flash/gift/giftcard_blank.png')] bg-no-repeat"
                >
                    <div
                        class="absolute top-[2px] left-[6px] grid h-[140px] w-[60px] place-items-center overflow-hidden"
                    >
                        {#if figure && sender}
                            <AvatarImage
                                {figure}
                                gender={AvatarGenderType.Unisex}
                                direction={3}
                                offsetY={0}
                            />
                        {:else}<img
                                src="/assets/flash/gift/gift_incognito.png"
                                alt=""
                            />{/if}
                    </div>
                    <div
                        class="absolute top-[31px] left-[95px] h-[85px] w-[190px] overflow-auto"
                    >
                        <FlashLabel
                            text={card.message}
                            textStyle="u_regular"
                            onloadfont={loadFlashFont}
                            wrap="font"
                            topAligned
                        />
                    </div>
                    {#if sender}<div class="absolute top-[120px] right-[21px]">
                            <FlashLabel
                                text={i18n.t(
                                    'widget.furni.present.message_from',
                                    undefined,
                                    { name: sender },
                                )}
                                textStyle="u_italic"
                                onloadfont={loadFlashFont}
                            />
                        </div>{/if}
                </div>
                {#if canOpen}
                    <Button
                        family="buttonThick"
                        variant={5}
                        tint="#00aa00"
                        class="h-[28px] w-[206px]"
                        onclick={() => roomPresent.confirm()}
                        >{@render buttonText(
                            i18n.t('widget.furni.present.open_gift'),
                            true,
                        )}</Button
                    >
                    {#if sender}<Button
                            variant={3}
                            class="h-[28px] w-[206px]"
                            onclick={() => roomPresent.returnGift()}
                            >{@render returnGiftLabel()}</Button
                        >{/if}
                {/if}
                <Button
                    variant={3}
                    class="h-[28px] w-[206px]"
                    onclick={() => roomPresent.close()}
                    >{@render buttonText(
                        i18n.t('widget.furni.present.keep_closed', 'Keep closed'),
                    )}</Button
                >
            </div>
        {:else if prize}
            <div class="flex w-[336px] flex-col items-center gap-[10px] bg-[#e9e9e9]">
                <div
                    class="flex h-[100px] w-[275px] items-center gap-[10px]"
                    role="status"
                >
                    <div
                        class="grid h-[80px] w-[81px] shrink-0 place-items-center bg-[url('/assets/flash/gift/gift_icon_background.png')] bg-no-repeat"
                    >
                        {#if rendering}
                            {#await rendering}{@render rewardImage(
                                    icon,
                                )}{:then image}{@render rewardImage(
                                    image?.url ?? icon,
                                )}{:catch}{@render rewardImage(icon)}{/await}
                        {:else}{@render rewardImage(icon)}{/if}
                    </div>
                    <div class="w-[184px]">
                        <FlashLabel
                            text={i18n.t(
                                surface
                                    ? 'widget.furni.present.spaces.message_opened'
                                    : 'widget.furni.present.message_opened',
                                undefined,
                                { product: name },
                            )}
                            textStyle="u_regular"
                            onloadfont={loadFlashFont}
                            wrap="font"
                        />
                    </div>
                </div>
                {#if placeable}
                    {#if prize.placedInRoom}
                        <Button
                            family="buttonThick"
                            variant={3}
                            class="h-[28px] w-[224px]"
                            onclick={() => roomPresent.close()}
                            >{@render buttonText(
                                i18n.t('widget.furni.present.keep_in_room'),
                            )}</Button
                        >
                    {:else}
                        <Button
                            family="buttonThick"
                            variant={3}
                            class="h-[28px] w-[226px]"
                            disabled={!roomPresent.canPlacePrize}
                            onclick={() => roomPresent.placePrize()}
                            >{@render buttonText(
                                i18n.t('widget.furni.present.place_in_room'),
                            )}</Button
                        >
                    {/if}
                    <Button
                        variant={3}
                        class="h-[28px] w-[230px]"
                        onclick={() => roomPresent.keepInInventory()}
                        >{@render buttonText(
                            i18n.t('widget.furni.present.put_in_inventory'),
                        )}</Button
                    >
                {/if}
                {#if sender}
                    <div
                        class="flex h-[70px] w-full items-center justify-evenly bg-[#96a4a5]"
                    >
                        <Button
                            family="buttonThick"
                            variant={5}
                            tint="#00aa00"
                            class="h-[28px] w-[246px]"
                            onclick={() => roomPresent.returnGift()}
                            >{@render returnGiftLabel()}</Button
                        >
                        {#if figure}<div
                                class="grid size-[45px] place-items-center overflow-hidden"
                            >
                                <AvatarImage
                                    {figure}
                                    gender={AvatarGenderType.Unisex}
                                    headOnly
                                    direction={2}
                                    offsetY={0}
                                />
                            </div>{/if}
                    </div>
                {:else}<div class="h-px w-full bg-[#aaa]"></div>{/if}
            </div>
        {/if}
    </ModalDialog>
{/if}

<style>
    .sparkles {
        position: absolute;
        width: 4px;
        height: 4px;
        background: #fff3a7;
        box-shadow:
            -16px -6px #fff,
            14px 5px #f7a4be,
            -9px 16px #a5e0ff,
            5px -15px #fff,
            19px -10px #ffe288,
            -21px 9px #f7a4be;
        animation: sparkle 650ms ease-out infinite;
    }
    @keyframes sparkle {
        from {
            transform: translateY(12px) scale(0.3);
        }
        to {
            transform: translateY(-12px) scale(1.6);
            opacity: 0;
        }
    }
    .prize {
        animation: reveal 270ms ease-out;
    }
    @keyframes reveal {
        from {
            transform: scale(0.65);
            opacity: 0;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .sparkles {
            display: none;
        }
        .prize {
            animation: none;
        }
    }
</style>
