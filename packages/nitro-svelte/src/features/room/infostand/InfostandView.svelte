<script lang="ts">
    import {
        RoomObjectCategoryEnum,
        RoomObjectUserType,
        SecurityLevelEnum,
    } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalogNavigation } from '#base/features/catalog/api';
    import {
        canPlaceOwnedCopy,
        loadInventoryForPlacement,
        placeOwnedCopy,
    } from '#base/features/inventory/api';
    import { room } from '#base/features/room/room.state.svelte';
    import { roomBuild } from '../roomBuild.state.svelte';
    import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
    import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { inspectRoomPlayer, isPlayerBlocked, user } from '#base/features/user/api';
    import { untrack } from 'svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { infostand } from './infostand.state.svelte';
    import { registerRoomInfostandHandlers } from '../handlers/register.svelte';
    import { infostandFurniturePermissions } from './infostandPermissions';

    import { readFurniInfo } from './infostandFurnitureInfo';
    import InfostandFurniture from './components/InfostandFurniture.svelte';
    import InfostandPlayer from './components/InfostandPlayer.svelte';
    import InfostandPet from './components/InfostandPet.svelte';
    import InfostandBot from './components/InfostandBot.svelte';

    /** doubles as the window-manager id, so the panel gets focus and stacking free */
    const WINDOW_ID = 'roomInfostand';
    registerRoomInfostandHandlers();
    let revision = $state(0);
    onRoomEvent(
        () => room.stage,
        'object-state-changed',
        event => {
            if (roomSelection.selected?.objectId === event.objectId) revision++;
        },
    );

    // Re-opening listens to the bus, not the snapshot: clicking the same object twice is
    // an event, and level-triggered state cannot express it.
    onRoomEvent(
        () => room.stage,
        'object-selected',
        () => windows.show(WINDOW_ID),
    );

    onRoomEvent(
        () => room.stage,
        'object-content-updated',
        event => {
            if (
                roomSelection.selected?.objectId === event.objectId &&
                roomSelection.selected.category === event.category
            )
                revision++;
        },
    );
    const selected = $derived(roomSelection.selected);
    const isUnit = $derived(selected?.category === RoomObjectCategoryEnum.Unit);

    const unit = $derived(
        selected && isUnit ? roomUnits.unit(selected.objectId) : undefined,
    );
    const furni = $derived.by(() => {
        void revision;
        return selected && !isUnit && room.stage
            ? readFurniInfo(room.stage, selected.objectId, selected.category)
            : undefined;
    });

    const permissions = $derived(
        furni
            ? infostandFurniturePermissions({
                  category: furni.category,
                  owned: furni.ownerId === user.userId,
                  roomOwner: room.isOwner,
                  controllerLevel: room.controllerLevel,
                  moderator: user.securityLevel >= SecurityLevelEnum.Moderator,
                  spectator: room.isSpectator,
                  stickie: furni.type.startsWith('post_it'),
                  usagePolicy: furni.usagePolicy,
                  useEnabled: config.values['infostand.use.button.enabled'] === true,
              })
            : undefined,
    );
    const close = () => windows.hide(WINDOW_ID);
    const canPlaceMore = $derived(!!furni && canPlaceOwnedCopy(furni));
    const placeMore = () => {
        if (furni && placeOwnedCopy(furni)) close();
    };
    $effect(() => {
        if (furni && windows.isVisible(WINDOW_ID) && roomBuild.canDecorate)
            loadInventoryForPlacement();
    });
    const unitWebId = $derived(unit?.webId);
    const unitType = $derived(unit?.userType);
    const blocked = $derived(
        unit?.userType === RoomObjectUserType.User && isPlayerBlocked(unit.webId),
    );
    const groupId = $derived(unit?.groupId);
    $effect(() => {
        if (!blocked && windows.isVisible(WINDOW_ID) && groupId && groupId > 0)
            infostand.requestGroupBadges(groupId);
    });
    $effect(() => {
        if (blocked || !windows.isVisible(WINDOW_ID) || !unitWebId) return;
        if (unitType === RoomObjectUserType.User)
            return untrack(() => inspectRoomPlayer(unitWebId));
        else if (unitType === RoomObjectUserType.Pet) infostand.requestPet(unitWebId);
    });
</script>

{#if selected && windows.isVisible(WINDOW_ID) && !blocked && (unit || furni)}
    <section
        class="pointer-events-auto absolute right-1 bottom-[58px] max-h-[calc(100%-58px)] max-w-full overflow-auto"
        style:z-index={windows.zIndexOf(WINDOW_ID)}
        aria-label={i18n.t('infostand.title', 'Info')}
        onpointerdown={() => windows.bringToFront(WINDOW_ID)}
    >
        {#if unit?.userType === RoomObjectUserType.User}
            {#key unit.webId}<InfostandPlayer {unit} onclose={close} />{/key}
        {:else if unit?.userType === RoomObjectUserType.Pet}
            {#key unit.webId}
                <InfostandPet
                    {unit}
                    info={infostand.petInfo?.petId === unit.webId
                        ? infostand.petInfo
                        : undefined}
                    onclose={close}
                    onbuyfood={() => catalogNavigation.open('pet_accessories')}
                />
            {/key}
        {:else if unit}
            <InfostandBot {unit} onclose={close} />
        {:else if furni && permissions}
            {#key `${furni.category}:${furni.objectId}`}
                <InfostandFurniture
                    info={furni}
                    {permissions}
                    onclose={close}
                    onbuy={(offerId: number) => catalogNavigation.openOffer(offerId)}
                    onplacemore={canPlaceMore ? placeMore : undefined}
                    onaction={(action: 'move' | 'rotate' | 'pickup' | 'use') =>
                        infostand.furnitureAction(action)}
                />
            {/key}
        {/if}
    </section>
{/if}
