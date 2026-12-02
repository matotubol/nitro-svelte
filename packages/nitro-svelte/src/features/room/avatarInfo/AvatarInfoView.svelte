<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import { on } from 'svelte/events';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { room } from '#base/features/room/room.state.svelte';
    import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
    import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
    import { isPlayerBlocked, openProfile, user } from '#base/features/user/api';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { friends } from '#base/features/friends/api';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';
    import { avatarMenu } from './avatarMenu.state.svelte';
    import { avatarModeration } from './avatarModeration.state.svelte';
    import type { AvatarModerationAction } from './avatarModerationPermissions';
    import { toggleAvatarMenu, validAvatarMenuTarget } from './avatarMenuSelection';
    import RoomObjectMenuAnchor from '#base/ui/room/RoomObjectMenuAnchor.svelte';
    import type { AvatarMenuAction } from './avatarMenuPermissions';
    import { roomBuild } from '../roomBuild.state.svelte';
    import DecoratingMenu from './components/DecoratingMenu.svelte';
    import AvatarMenu from './components/AvatarMenu.svelte';
    import RoomNameBubbleView from './RoomNameBubbleView.svelte';

    // Menu disclosure is local UI state, never a second room selection.
    let opened = $state<number | undefined>(undefined);
    const selected = $derived(roomSelection.selected);
    const unit = $derived(
        selected?.category === RoomObjectCategoryEnum.Unit
            ? roomUnits.unit(selected.objectId)
            : undefined,
    );
    const target = $derived(validAvatarMenuTarget(opened, selected, unit));
    const permissions = $derived(avatarMenu.permissions());
    onRoomEvent(
        () => room.stage,
        'object-selected',
        () => {
            opened = toggleAvatarMenu(opened, roomSelection.selected);
            avatarMenu.reset();
            const next = avatarMenu.permissions();
            if (next.dance_1.visible && next.dance_stop.enabled)
                avatarMenu.setPage('dance');
        },
    );
    onRoomEvent(
        () => room.stage,
        'object-deselected',
        () => {
            opened = undefined;
        },
    );
    $effect(() => {
        if (target === undefined) return;
        return on(document, 'keydown', event => {
            if (event.key === 'Escape') opened = undefined;
        });
    });
</script>

<RoomNameBubbleView menuOpen={target !== undefined} />
{#if roomBuild.isDecorating && roomUnits.ownObjectId !== undefined}
    <RoomObjectMenuAnchor objectId={roomUnits.ownObjectId}
        ><DecoratingMenu
            onstop={() => roomBuild.setDecorating(false)}
        /></RoomObjectMenuAnchor
    >
{/if}
{#if target !== undefined && unit && !(roomBuild.isDecorating && target === roomUnits.ownObjectId)}
    {#key target}
        <RoomObjectMenuAnchor objectId={target}>
            <AvatarMenu
                name={unit.name}
                onprofile={() => {
                    openProfile(unit.webId);
                    opened = undefined;
                }}
                minimized={avatarMenu.minimized}
                ontoggle={() => (avatarMenu.minimized = !avatarMenu.minimized)}
                blocked={isPlayerBlocked(unit.webId)}
                clubMember={user.clubLevel > 0}
                onclub={() => windows.show('hcCenter')}
                own={unit.webId === user.userId}
                respectLeft={user.info.respectLeft}
                respectUnlimited={user.respect.unlimited}
                relationshipType={friends.relationships[unit.webId] ?? 0}
                {permissions}
                moderation={avatarModeration.permissions()}
                onmoderation={(action: AvatarModerationAction) => {
                    if (avatarModeration.act(action, target)) opened = undefined;
                }}
                page={avatarMenu.page}
                expressionsEnabled={config.values['avatar.expressions_menu.enabled'] ===
                    true}
                onpage={(page: 'main' | 'expressions' | 'dance' | 'signs') =>
                    avatarMenu.setPage(page)}
                onaction={(action: AvatarMenuAction) => {
                    if (
                        avatarMenu.act(action, target) &&
                        !(
                            action === 'respect' &&
                            (user.respect.unlimited || user.info.respectLeft > 0)
                        )
                    )
                        opened = undefined;
                }}
            />
        </RoomObjectMenuAnchor>
    {/key}
{/if}
