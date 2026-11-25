<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { NitroLogger, SecurityLevelEnum } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import Button from '#base/ui/controls/Button.svelte';
    import InfostandActions from './InfostandActions.svelte';
    import InfostandDivider from './InfostandDivider.svelte';
    import InfostandPanel from './InfostandPanel.svelte';
    import type { RoomFurniInfo } from '../infostandFurnitureInfo';
    import type { infostandFurniturePermissions } from '../infostandPermissions';
    import { infostand } from '../infostand.state.svelte';
    type Permissions = ReturnType<typeof infostandFurniturePermissions>;
    const {
        info,
        permissions,
        onclose,
        onaction,
        onbuy,
        onplacemore,
        previewImage,
    }: {
        info: RoomFurniInfo;
        permissions: Permissions;
        onclose: () => void;
        onaction: (action: 'move' | 'rotate' | 'pickup' | 'use') => void;
        onbuy: (offerId: number) => void;
        onplacemore?: () => void;
        previewImage?: string;
    } = $props();
    let image = $state<string>();
    let imageHeight = $state(45);
    let loading = $state(false);
    const buyOffer = $derived.by(() => {
        const offer = info.purchaseOfferId;
        if (offer === undefined || !Number.isSafeInteger(offer) || offer < 0)
            return undefined;
        if (info.ownerId === user.userId && (info.expirySeconds ?? -1) >= 0)
            return undefined;
        return offer;
    });
    const buy = () => {
        if (buyOffer !== undefined) onbuy(buyOffer);
    };
    const actions = $derived([
        ...(permissions.move
            ? [
                  {
                      id: 'move',
                      label: i18n.t('infostand.button.move', 'Move'),
                      run: () => onaction('move'),
                  },
              ]
            : []),
        ...(permissions.rotate
            ? [
                  {
                      id: 'rotate',
                      label: i18n.t('infostand.button.rotate', 'Rotate'),
                      run: () => onaction('rotate'),
                  },
              ]
            : []),
        ...(permissions.pickup
            ? [
                  {
                      id: 'pickup',
                      label: permissions.eject
                          ? i18n.t('infostand.button.eject', 'Eject')
                          : i18n.t('infostand.button.pickup', 'Pick up'),
                      run: () => onaction('pickup'),
                  },
              ]
            : []),
        ...(permissions.use
            ? [
                  {
                      id: 'use',
                      label: i18n.t('infostand.button.use', 'Use'),
                      run: () => onaction('use'),
                  },
              ]
            : []),
    ]);
    $effect(() => {
        const current = info;
        if (previewImage) {
            image = previewImage;
            loading = false;
            return;
        }
        let cancelled = false;
        loading = true;
        infostand
            .furnitureImage(current)
            .then(result => {
                if (cancelled) return;
                image = result?.url;
                imageHeight = Math.max(45, Math.min(result?.height ?? 40, 200));
                loading = false;
            })
            .catch(error => {
                if (!cancelled) {
                    image = undefined;
                    loading = false;
                }
                NitroLogger.warn('Infostand furniture image failed', error);
            });
        return () => {
            cancelled = true;
        };
    });
</script>

<div class="flex max-w-full flex-col items-end gap-[10px]">
    <InfostandPanel title={info.name} {onclose}>
        <div class="flex flex-col gap-[5px]">
            <InfostandDivider />
            <div class="w-[170px] py-[5px]" aria-busy={loading}>
                <div
                    class="ml-[5px] flex w-[140px] items-center justify-center overflow-hidden"
                    style:height="{imageHeight}px"
                >
                    {#if image}<img
                            src={image}
                            alt={info.name}
                            class="pixel-art max-h-none max-w-none shrink-0"
                            onload={event => {
                                if (
                                    previewImage &&
                                    event.currentTarget instanceof HTMLImageElement
                                )
                                    imageHeight = Math.max(
                                        45,
                                        Math.min(
                                            event.currentTarget.naturalHeight,
                                            200,
                                        ),
                                    );
                            }}
                        />{/if}
                </div>
            </div>
            {#if info.ownerName}
                <InfostandDivider />
                <div class="flex min-h-[17px] items-start">
                    <span class="mt-0.5 h-[15px] w-5 shrink-0">
                        <img
                            src="/assets/flash/infostand/owner-profile.png"
                            class="pixel-art"
                            width="13"
                            height="11"
                            alt=""
                        />
                    </span>
                    <span class="w-[150px] min-w-0 pt-px pl-0.5">
                        <FlashLabel
                            text={info.ownerName}
                            textStyle="regular_advanced"
                            onloadfont={loadFlashFont}
                            color={0xffffff}
                            wrap={13}
                        />
                    </span>
                </div>
            {/if}
            {#if onplacemore || buyOffer !== undefined}
                <div class="flex flex-wrap gap-[5px]">
                    {#if onplacemore}
                        <Button
                            family="containerButton"
                            variant={0}
                            class="text-style-button-regular flex h-[23px] items-center gap-1 px-1.5"
                            onclick={onplacemore}
                        >
                            <img
                                class="pixel-art"
                                src="/assets/flash/infostand/place-more.png"
                                alt=""
                            />
                            <FlashLabel
                                text={i18n.t(
                                    'infostand.button.place_more',
                                    'Place More',
                                )}
                                textStyle="regular"
                                onloadfont={loadFlashFont}
                                center
                            />
                        </Button>
                    {/if}
                    {#if buyOffer !== undefined}
                        <Button
                            family="containerButton"
                            variant={0}
                            class="text-style-button-regular flex h-[23px] items-center gap-1 px-1.5"
                            onclick={buy}
                        >
                            <img
                                class="pixel-art"
                                src="/assets/flash/infostand/buy.png"
                                alt=""
                            />
                            <FlashLabel
                                text={i18n.t('infostand.button.buy', 'Buy')}
                                textStyle="regular"
                                onloadfont={loadFlashFont}
                                center
                            />
                        </Button>
                    {/if}
                </div>
            {/if}
            {#if user.securityLevel >= SecurityLevelEnum.Moderator}
                <InfostandDivider />
                <p>
                    <FlashLabel
                        text={`id: ${info.objectId}`}
                        textStyle="regular_advanced"
                        onloadfont={loadFlashFont}
                        color={0xffffff}
                    />
                </p>
            {/if}
        </div>
    </InfostandPanel>
    <InfostandActions {actions} />
</div>
