<script lang="ts">
    import {
        RoomObjectCategoryEnum,
        RoomObjectUserType,
        SecurityLevelEnum,
    } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { room } from '#base/features/room/room.state.svelte';
    import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
    import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { user } from '#base/features/user/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { infostand } from './infostand.state.svelte';
    import { registerRoomInfostandHandlers } from '../handlers/register.svelte';
    import { infostandFurniturePermissions } from './infostandPermissions';
    import InfostandPanel from './components/InfostandPanel.svelte';

    import { readFurniInfo } from './infostandFurnitureInfo';
    import InfostandFurniture from './components/InfostandFurniture.svelte';
    import InfostandPlayer from './components/InfostandPlayer.svelte';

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
    $effect(() => {
        if (unit?.userType === RoomObjectUserType.User)
            infostand.requestPlayer(unit.webId);
    });
</script>

{#if selected && windows.isVisible(WINDOW_ID) && (unit || furni)}
    <section
        class="pointer-events-auto absolute right-[5px] bottom-[57px] max-h-[calc(100%-57px)] max-w-full overflow-auto"
        style:z-index={windows.zIndexOf(WINDOW_ID)}
        aria-label={i18n.t('infostand.title', 'Info')}
        onpointerdown={() => windows.bringToFront(WINDOW_ID)}
    >
        {#if unit?.userType === RoomObjectUserType.User}
            {#key unit.webId}<InfostandPlayer {unit} onclose={close} />{/key}
        {:else if unit}
            <InfostandPanel title={unit.name} onclose={close}
                ><p>{unit.motto}</p></InfostandPanel
            >
        {:else if furni && permissions}
            <InfostandFurniture
                info={furni}
                {permissions}
                onclose={close}
                onaction={(action: 'move' | 'rotate' | 'pickup' | 'use') =>
                    infostand.furnitureAction(action)}
            />
        {/if}
    </section>
{/if}
