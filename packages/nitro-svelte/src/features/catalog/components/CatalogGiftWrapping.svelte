<script lang="ts">
    import { user } from '#base/features/user/api';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import GiftWrapImage from '#base/ui/room/GiftWrapImage.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Checkbox from '#base/ui/controls/Checkbox.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import { catalog } from '../catalog.state.svelte';
    import { catalogAlertMessage } from '../catalogAlert';
    import {
        isGiftWrappingOffered,
        NO_DECORATION,
        VALENTINES_BOX,
    } from '../layouts/giftWrapping';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';
    import type { CatalogOffer } from '../catalogOffer';
    import CatalogColorSwatch from './CatalogColorSwatch.svelte';
    import CatalogText from './CatalogText.svelte';

    const { offer, onclose }: { offer: CatalogOffer; onclose: () => void } = $props();
    let showFace = $state(true);
    let recipientName = $derived(catalog.confirmation?.recipient ?? '');
    let greeting = $state('');
    const config = $derived(catalog.wrapping);
    const busy = $derived(catalog.isPurchasePending || !!catalog.dialogAlert);
    const wraps = $derived(
        (config?.wrappingSprites ?? [])
            .map(id => furniData.getFloorItem(id))
            .filter(item => item !== undefined)
            .filter(item => item.className === 'present_wrap' && item.colors.length)
            .sort((a, b) => a.colorIndex - b.colorIndex),
    );
    // The Habbo picker adds one randomly chosen basic present alongside the numbered styles.
    const BASIC_BOX = -1;
    const basicWrap = $derived.by(() => {
        const choices = (config?.defaultSprites ?? [])
            .map(id => furniData.getFloorItem(id))
            .filter(item => item !== undefined);
        return choices.at(Math.floor(Math.random() * choices.length));
    });
    const boxChoices = $derived([
        ...(wraps.length ? (config?.boxes ?? []) : []),
        ...(basicWrap ? [BASIC_BOX] : []),
    ]);
    let colorWrap = $derived(wraps.at(0));
    let box = $derived(boxChoices.at(0) ?? BASIC_BOX);
    let ribbon = $derived(config?.ribbons.at(0) ?? 0);
    const basic = $derived(box === BASIC_BOX);
    const colorable = $derived(box >= 0 && box <= 2);
    const ribbonEditable = $derived(!basic && box !== VALENTINES_BOX);
    const wrap = $derived(basic ? basicWrap : colorWrap);
    const decoration = $derived(box === VALENTINES_BOX ? NO_DECORATION : ribbon);
    const selection = $derived(
        wrap && {
            wrapSpriteId: wrap.id,
            box: basic ? 0 : box,
            ribbon: basic ? 0 : decoration,
        },
    );
    const available = $derived(!!selection && isGiftWrappingOffered(config, selection));

    const recipient = $derived(i18n.t('catalog.gift_wrapping_new.name_hint'));
    const message = $derived(i18n.t('catalog.gift_wrapping_new.message_hint'));
</script>

{#snippet picker(
    part: string,
    label: string,
    choices: readonly number[],
    selected: number,
    select: (value: number) => void,
)}
    <div
        role="group"
        aria-label={label}
        class="flex items-center gap-1"
        class:invisible={basic && part === 'ribbon'}
    >
        {#each [-1, 1] as step (step)}
            <Button
                family="containerButton"
                variant={0}
                disabled={choices.length < 2 || (part === 'ribbon' && !ribbonEditable)}
                aria-label={step < 0
                    ? i18n.t('habbo.way.previous.button')
                    : i18n.t('habbo.way.next.button')}
                onclick={() =>
                    select(
                        choices[
                            (choices.indexOf(selected) + step + choices.length) %
                                choices.length
                        ],
                    )}
                class="grid size-[25px] shrink-0 place-items-center p-0"
            >
                <span
                    class="habbo-icon brightness-0 {step < 0
                        ? 'icon-arrow-left'
                        : 'icon-arrow-right'}"
                    aria-hidden="true"
                ></span>
            </Button>
        {/each}
        <CatalogText
            text={i18n.t(
                'catalog.gift_wrapping_new.' +
                    part +
                    '.' +
                    (selected === BASIC_BOX ? 'default' : selected),
            )}
            textStyle="u_bold"
            wrap="font"
        />
    </div>
{/snippet}

<ModalDialog
    title={i18n.t('catalog.gift_wrapping.title')}
    variant={3}
    width={342}
    height={482}
    {onclose}
    {busy}
    draggable
>
    <Border
        variant={3}
        tint="#e9e9e9"
        class="relative mt-[10px] h-[440px] px-[10px] pt-3"
    >
        <fieldset
            disabled={catalog.isPurchasePending}
            inert={!!catalog.dialogAlert}
            class="contents"
        >
            <div class="flex items-center gap-[7px]">
                <Border variant={0} class="h-[27px] flex-1">
                    <input
                        class="size-full border-0 bg-transparent px-2 text-[13px] placeholder:italic"
                        bind:value={recipientName}
                        maxlength={32}
                        autocomplete="off"
                        aria-label={recipient}
                        placeholder={recipient}
                    />
                </Border>
                <img
                    class="mr-0.5"
                    src="/assets/flash/gift/common_small_pen.png"
                    alt=""
                />
            </div>
            <div
                class="relative mt-[17px] h-[149px] w-[306px] bg-[url('/assets/flash/gift/gift_tag.png')] bg-no-repeat"
            >
                <div
                    class="absolute inset-y-0 left-[5px] grid w-[60px] place-items-center overflow-hidden"
                >
                    {#if showFace && user.figure}
                        <AvatarImage
                            figure={user.figure}
                            gender={user.gender}
                            direction={3}
                            offsetY={0}
                        />
                    {:else}
                        <img src="/assets/flash/gift/incognito.png" alt="" />
                    {/if}
                </div>
                <textarea
                    class="absolute top-[21px] left-[85px] h-[85px] w-[190px] resize-none border-0 bg-transparent p-0 text-[13px] leading-[19px] placeholder:italic"
                    bind:value={greeting}
                    maxlength={140}
                    aria-label={message}
                    placeholder={message}
                ></textarea>
                {#if showFace && user.name}
                    <span class="absolute right-[31px] bottom-[17px] text-xs italic">
                        {i18n.t('catalog.gift_wrapping_new.message_from', undefined, {
                            name: user.name,
                        })}
                    </span>
                {/if}
            </div>
            <div class="mt-3 ml-[35px] text-xs">
                <Checkbox
                    bind:checked={showFace}
                    label={i18n.t('catalog.gift_wrapping.show_face.title')}
                />
            </div>
            <div class="absolute top-[253px] flex w-[306px] items-center gap-[10px]">
                <Border
                    variant={0}
                    tint="#f1f1f1"
                    class="grid size-[82px] shrink-0 place-items-center overflow-hidden p-1"
                >
                    {#if wrap && selection}
                        <GiftWrapImage
                            {wrap}
                            extras={selection.box * 1000 + selection.ribbon}
                            alt={wrap.localizedName}
                        />
                    {/if}
                </Border>
                <div class="grid min-w-0 flex-1 gap-[13px]">
                    {@render picker(
                        'box',
                        i18n.t('catalog.gift_wrapping.pick_box'),
                        boxChoices,
                        box,
                        value => (box = value),
                    )}
                    {@render picker(
                        'ribbon',
                        i18n.t('catalog.gift_wrapping.pick_ribbon'),
                        config?.ribbons ?? [],
                        decoration,
                        value => (ribbon = value),
                    )}
                </div>
            </div>
            <div class="absolute inset-x-[10px] top-[341px]">
                <CatalogText
                    text={i18n.t('catalog.gift_wrapping.pick_color')}
                    textStyle="u_bold"
                />
                <div
                    class="my-0.5 flex gap-0.5 overflow-x-auto"
                    class:opacity-50={!colorable}
                >
                    {#each wraps as item (item.id)}
                        <CatalogColorSwatch
                            color={'#' + item.colors[0].toString(16).padStart(6, '0')}
                            label={item.localizedName}
                            selected={colorable && colorWrap === item}
                            disabled={!colorable}
                            onclick={() => (colorWrap = item)}
                        />
                    {/each}
                </div>
                {#if catalog.alert && !catalog.dialogAlert}
                    <p role="alert" class="text-[11px] text-red-800">
                        {catalogAlertMessage(catalog.alert)}
                    </p>
                {:else if config === null}
                    <button
                        class="text-xs underline"
                        type="button"
                        onclick={() => catalog.requestWrapping()}
                        >{i18n.t('catalog.alert.purchaseerror.title')}</button
                    >
                {:else if !config}
                    <p class="text-[11px]">
                        {i18n.t('generic.wait')}
                    </p>
                {:else if !available}
                    <p class="text-[11px]">
                        {i18n.t('catalog.alert.purchasenotallowed.title')}
                    </p>
                {:else}
                    <div class="flex items-center gap-1 text-xs">
                        {i18n.t('catalog.purchase.confirmation.total_price')}
                        <CatalogOfferPrice {offer} preview small />
                    </div>
                {/if}
            </div>
            <div
                class="absolute inset-x-[10px] bottom-[11px] flex items-center justify-between"
            >
                <button
                    type="button"
                    class="cursor-pointer text-xs underline"
                    onclick={onclose}>{i18n.t('catalog.gift_wrapping.cancel')}</button
                >
                <Button
                    family="buttonThick"
                    variant={3}
                    class="h-[25px] w-[150px]"
                    disabled={!recipientName.trim() ||
                        !available ||
                        catalog.isPurchasePending}
                    onclick={() => {
                        if (selection)
                            catalog.confirmPurchase({
                                ...selection,
                                recipient: recipientName.trim(),
                                message: greeting,
                                showSender: showFace,
                            });
                    }}
                >
                    <CatalogText
                        text={i18n.t('catalog.gift_wrapping.give_gift')}
                        textStyle="button_shiny_bold"
                        center
                    />
                </Button>
            </div>
        </fieldset>
    </Border>
</ModalDialog>
