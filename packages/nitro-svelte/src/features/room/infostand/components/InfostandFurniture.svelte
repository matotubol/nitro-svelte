<script lang="ts">
    import { NitroLogger, SecurityLevelEnum } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import Button from '#base/ui/controls/Button.svelte';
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
        previewImage,
    }: {
        info: RoomFurniInfo;
        permissions: Permissions;
        onclose: () => void;
        onaction: (action: 'move' | 'rotate' | 'pickup' | 'use') => void;
        previewImage?: string;
    } = $props();
    let image = $state<string>();
    let imageHeight = $state(45);
    let loading = $state(false);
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
            <div class="h-px bg-[#333333]"></div>
            <div class="w-[170px] py-[5px]" aria-busy={loading}>
                <div
                    class="ml-[5px] flex w-[140px] items-center justify-center overflow-hidden"
                    style:height="{imageHeight}px"
                >
                    {#if image && !loading}<img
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
                <div class="h-px bg-[#333333]"></div>
                <div class="flex min-h-[17px] items-start">
                    <img
                        src="/assets/flash/friends/icon-profile-sm.png"
                        class="mt-[2px] h-[15px] w-[20px] shrink-0 object-contain"
                        alt=""
                    />
                    <span class="w-[150px] min-w-0 break-words">{info.ownerName}</span>
                </div>
            {/if}
            {#if user.securityLevel >= SecurityLevelEnum.Moderator}
                <div class="h-px bg-[#333333]"></div>
                <p>id: {info.objectId}</p>
            {/if}
        </div>
    </InfostandPanel>
    {#if permissions.move || permissions.rotate || permissions.pickup || permissions.use}
        <div class="flex max-w-full flex-wrap justify-end gap-[10px]">
            {#if permissions.move}<Button
                    variant={1}
                    class="h-[25px] px-[10px] text-xs"
                    onclick={() => onaction('move')}
                    >{i18n.t('infostand.button.move', 'Move')}</Button
                >{/if}
            {#if permissions.rotate}<Button
                    variant={1}
                    class="h-[25px] px-[10px] text-xs"
                    onclick={() => onaction('rotate')}
                    >{i18n.t('infostand.button.rotate', 'Rotate')}</Button
                >{/if}
            {#if permissions.pickup}<Button
                    variant={1}
                    class="h-[25px] px-[10px] text-xs"
                    onclick={() => onaction('pickup')}
                    >{permissions.eject
                        ? i18n.t('infostand.button.eject', 'Eject')
                        : i18n.t('infostand.button.pickup', 'Pick up')}</Button
                >{/if}
            {#if permissions.use}<Button
                    variant={1}
                    class="h-[25px] px-[10px] text-xs"
                    onclick={() => onaction('use')}
                    >{i18n.t('infostand.button.use', 'Use')}</Button
                >{/if}
        </div>
    {/if}
</div>
