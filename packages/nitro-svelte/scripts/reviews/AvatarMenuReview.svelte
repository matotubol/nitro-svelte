<script lang="ts">
    import { untrack } from 'svelte';
    import {
        AvatarGenderType,
        RoomObjectCategoryEnum,
        RoomObjectUserType,
        RoomObjectVariableEnum,
        Vector3d,
    } from '@nitrodevco/nitro-api';
    import {
        AvatarExpressionComposer,
        ChangePostureComposer,
        DanceComposer,
        SignComposer,
        MoveAvatarComposer,
        KickUserComposer,
        AssignRightsComposer,
        RemoveRightsComposer,
        IgnoreUserComposer,
        UnignoreUserComposer,
        BlockUserComposer,
        UnblockUserComposer,
        AcceptFriendComposer,
        RequestFriendComposer,
        GetExtendedProfileComposer,
        GetRelationshipStatusInfoComposer,
        GetSelectedBadgesComposer,
        type ExtendedProfileMessageType,
        SetRelationshipStatusComposer,
    } from '@nitrodevco/nitro-packets';
    import { room } from '../../src/features/room/api';
    import { roomSelection } from '../../src/features/room/api';
    import { roomUnits } from '../../src/features/room/api';
    import { roomModeration } from '../../src/features/room/api';
    import { roomRestrictionsHandler } from '../../src/features/room/handlers/roomRestrictions.handler.svelte';
    import { user } from '../../src/features/user/api';
    import { playerBlocks } from '../../src/features/user/playerBlocks.state.svelte';
    import { friends } from '../../src/features/friends/api';
    import { FriendRequestNotice } from '../../src/features/friends';
    import { profile } from '../../src/features/user/profile/profile.state.svelte';
    import { updatePlayerDetails } from '../../src/features/user/profile/playerDetails.state.svelte';
    import ProfileView from '../../src/features/user/profile/ProfileView.svelte';
    import { windows } from '../../src/runtime/windows/windows.state.svelte';
    import { config } from '../../src/runtime/config/config.state.svelte';
    import { socket } from '../../src/runtime/net/socket.svelte';
    import RoomStageHost from '../../src/app/RoomStageHost.svelte';
    import RoomOverlaysView from '../../src/features/room/RoomOverlaysView.svelte';
    import ChatInput from '../../src/features/room/chat/components/ChatInput.svelte';

    let action = $state('No action sent');
    roomRestrictionsHandler();
    let error = $state('');
    let visits = $state(0);
    let walked = 0;
    const units = ['Alice', 'Bob', 'Edge'].map((name, index) => ({
        objectId: index + 1,
        webId: index + 1,
        name,
        motto: 'Object menu renderer fixture',
        figure: 'hd-180-1.hr-100-40.ch-210-66.lg-270-82.sh-290-80',
        gender: AvatarGenderType.Male,
        userType: RoomObjectUserType.User,
        controllerLevel: 0,
    }));
    const locations = [
        new Vector3d(3, 3, 0),
        new Vector3d(5, 3, 0),
        new Vector3d(1, 6, 0),
    ];
    const previousSend = socket.send;
    const previousPhase = socket.phase;
    socket.phase = 'ready';
    const pending = new Set<number>();
    function changed(id: number) {
        profile.refresh(id, friends.needsRequestRefresh(id));
    }
    function snapshot(id: number) {
        const unit = units.find(u => u.webId === id);
        if (!unit) return;
        const data: ExtendedProfileMessageType = {
            userId: id,
            userName: unit.name,
            figure: unit.figure,
            motto: unit.motto,
            creationDate: '2026-11-25',
            achievementScore: 10,
            friendCount: friends.friendIds.includes(id) ? 1 : 0,
            isFriend: friends.friendIds.includes(id),
            isFriendRequestSent: pending.has(id),
            isOnline: true,
            onlineStatus: 1,
            guilds: [],
            lastAccessSinceInSeconds: 0,
            openProfileWindow: true,
            isHidden: false,
            accountLevel: 1,
            integerField24: 0,
            starGemCount: 0,
            booleanField26: false,
            booleanField27: false,
        };
        friends.receiveProfile(data);
        profile.receive(data);
    }
    // This isolated fixture echoes the corresponding server update into the real
    // RoomStage. It has no socket and never mutates a connected room.
    socket.send = composer =>
        untrack(() => {
            action = `Fixture operation: ${composer.constructor.name}`;
            const stage = room.stage;
            if (!stage) return;
            const payload = composer.compose();
            if (composer instanceof GetExtendedProfileComposer) {
                queueMicrotask(() => snapshot(Number(payload[0])));
            } else if (composer instanceof GetRelationshipStatusInfoComposer) {
                updatePlayerDetails(Number(payload[0]), { relationships: [] });
            } else if (composer instanceof GetSelectedBadgesComposer) {
                updatePlayerDetails(Number(payload[0]), { badges: [] });
            } else if (
                composer instanceof BlockUserComposer ||
                composer instanceof UnblockUserComposer
            ) {
                const userId = Number(payload[0]);
                queueMicrotask(() =>
                    playerBlocks.receiveUpdate({
                        result: composer instanceof BlockUserComposer ? 1 : 0,
                        userId,
                    }),
                );
            } else if (composer instanceof RequestFriendComposer) {
                pending.add(Number(payload[0]));
                queueMicrotask(() => changed(Number(payload[0])));
            } else if (composer instanceof AcceptFriendComposer) {
                friends.updateFriend(Number(payload[1]), true);
            } else if (composer instanceof SetRelationshipStatusComposer) {
                friends.updateFriend(Number(payload[0]), true, Number(payload[1]));
            } else if (composer instanceof IgnoreUserComposer) {
                user.setIgnoredUsers([...user.ignoredUserIds, Number(payload[0])]);
            } else if (composer instanceof UnignoreUserComposer) {
                const target = units.find(unit => unit.name === payload[0]);
                if (target)
                    user.setIgnoredUsers(
                        user.ignoredUserIds.filter(id => id !== target.webId),
                    );
            } else if (composer instanceof AvatarExpressionComposer) {
                stage.update.updateUserAction(
                    1,
                    RoomObjectVariableEnum.FigureSleep,
                    payload[0] === 5 ? 1 : 0,
                );
                if (payload[0] !== 5)
                    stage.update.updateUserAction(
                        1,
                        RoomObjectVariableEnum.FigureExpression,
                        Number(payload[0]),
                    );
            } else if (composer instanceof DanceComposer) {
                stage.update.updateUserAction(1, RoomObjectVariableEnum.FigureSleep, 0);
                stage.update.updateUserAction(
                    1,
                    RoomObjectVariableEnum.FigureDance,
                    Number(payload[0]),
                );
            } else if (composer instanceof SignComposer) {
                stage.update.updateUserAction(1, RoomObjectVariableEnum.FigureSleep, 0);
                stage.update.updateUserAction(
                    1,
                    RoomObjectVariableEnum.FigureSign,
                    Number(payload[0]),
                );
            } else if (composer instanceof ChangePostureComposer) {
                const handle = stage.objects.get(RoomObjectCategoryEnum.Unit, 1);
                if (handle) {
                    const location = handle.location;
                    stage.update.updateUser(
                        1,
                        new Vector3d(location.x, location.y, location.z),
                        undefined,
                        Number(payload[0]) === 1,
                        0,
                        new Vector3d(90),
                        90,
                    );
                    stage.update.updateUserPosture(
                        1,
                        Number(payload[0]) === 1 ? 'sit' : 'std',
                        '0',
                    );
                    stage.update.updateUserAction(
                        1,
                        RoomObjectVariableEnum.FigureSleep,
                        0,
                    );
                }
            } else if (composer instanceof MoveAvatarComposer) {
                const x = Number(payload[0]),
                    y = Number(payload[1]);
                stage.update.updateUserAction(1, RoomObjectVariableEnum.FigureSleep, 0);
                stage.update.updateUser(
                    1,
                    new Vector3d(x, y, 0),
                    undefined,
                    false,
                    0,
                    new Vector3d(90),
                    90,
                );
                stage.update.updateUserPosture(1, 'std', '0');
            } else if (composer instanceof KickUserComposer) {
                roomUnits.removeUnit(Number(payload[0]));
                stage.update.removeUser(Number(payload[0]));
            } else if (composer instanceof AssignRightsComposer) {
                roomUnits.setControllerLevel(Number(payload[0]), 1);
            } else if (composer instanceof RemoveRightsComposer) {
                roomUnits.setControllerLevel(Number(payload[1]), 0);
            }
            roomUnits.notifyAvatarStateChanged();
        });
    $effect(() => () => {
        profile.disconnect();
        playerBlocks.reset();
        friends.reset();
        socket.phase = previousPhase;
        socket.send = previousSend;
        room.close();
    });
    config.set({
        ...config.values,
        'avatar.expressions_menu.enabled': true,
        'avatar.sitting.enabled': true,
        'avatar.signs.enabled': true,
    });
    user.info = {
        ...user.info,
        userId: 1,
        name: 'Alice',
        figure: units[0].figure,
        respectLeft: 3,
    };

    function openRoom() {
        room.open(99000 + ++visits);
        walked = 0;
        room.setEntryTile({ x: 0, y: 2, rotation: 2 });
        room.setFloorPlan(
            'xxxxxxxx\r0000000x\r0000000x\r0000000x\r0000000x\r0000000x\r0000000x\rxxxxxxxx',
            -1,
        );
        const stage = room.stage!;
        stage.scene.setBackgroundVisible(false);
        stage.camera.centerOnTile(3, 3, 0);
        roomUnits.addUnits(units);
        roomUnits.setOwnObjectId(1);
        room.isOwner = true;
        room.controllerLevel = 4;
        for (const unit of units) {
            stage.update.addUser(
                unit.objectId,
                locations[unit.objectId - 1],
                new Vector3d(90),
                90,
                unit.userType,
                unit.figure,
                unit.gender,
            );
            stage.update.updateUserPosture(unit.objectId, 'std', '0');
        }
        stage.update.updateUserOwn(1);
        roomModeration.setRoomMetadata(room.id!, {
            ownerId: 1,
            tradeType: 2,
            groupId: 0,
            canMute: true,
            isGroupMember: false,
            moderation: { whoCanMute: 0, whoCanKick: 0, whoCanBan: 0 },
        });
    }
    openRoom();
    friends.receiveFragment(1, 0, []);
    friends.receiveRequests([], true);
    function select(id: number) {
        if (room.stage)
            roomSelection.select(room.stage, id, RoomObjectCategoryEnum.Unit);
    }
</script>

<svelte:window onerror={event => (error = event.message)} />

<div class="fixed inset-0 overflow-hidden bg-[#263b42] text-white">
    <RoomStageHost />
    <RoomOverlaysView />
    <FriendRequestNotice />
    {#if windows.isVisible('profile')}<ProfileView />{/if}
    <div
        class="absolute top-0 left-0 z-50 flex w-full flex-wrap items-center gap-4 bg-white p-3 text-black"
    >
        <strong>Isolated renderer fixture</strong>
        <button onclick={() => select(1)}>Select self</button>
        <button onclick={() => select(2)}>Select Bob</button>
        <button
            onclick={() =>
                room.stage?.events.emit('object-roll-over', {
                    objectId: 2,
                    category: RoomObjectCategoryEnum.Unit,
                })}>Hover Bob</button
        >
        <button
            onclick={() => {
                pending.delete(2);
                changed(2);
            }}>Bob declines request</button
        >
        <button onclick={() => select(3)}>Select edge avatar</button>
        <button
            onclick={() => {
                if (room.stage) roomSelection.deselect(room.stage);
            }}>Floor click</button
        >
        <button onclick={() => room.stage?.camera.panBy(60, 0)}>Pan camera</button>
        <button
            onclick={() => {
                walked = (walked + 1) % 2;
                room.stage?.update.updateUser(
                    2,
                    locations[1],
                    new Vector3d(5, 3 + walked, 0),
                    false,
                    0,
                    new Vector3d(90),
                    90,
                );
            }}>Walk Bob</button
        >
        <button
            onclick={() => {
                user.clubLevel = user.clubLevel ? 0 : 1;
            }}>Toggle club</button
        >
        <button
            onclick={() => {
                room.isOwner = !room.isOwner;
                room.controllerLevel = room.isOwner ? 4 : 0;
                const metadata = roomModeration.current;
                if (room.id !== undefined && metadata)
                    roomModeration.setRoomMetadata(room.id, {
                        ...metadata,
                        ownerId: room.isOwner ? 1 : 99,
                    });
            }}>Toggle room owner</button
        >
        <button
            onclick={() => {
                room.isOwner = false;
                room.controllerLevel = 1;
                const metadata = roomModeration.current;
                if (room.id !== undefined && metadata)
                    roomModeration.setRoomMetadata(room.id, {
                        ...metadata,
                        ownerId: 99,
                        moderation: { whoCanMute: 1, whoCanKick: 1, whoCanBan: 1 },
                    });
            }}>Use room rights</button
        >
        <button
            onclick={() => {
                const metadata = roomModeration.current;
                if (room.id !== undefined && metadata)
                    roomModeration.setRoomMetadata(room.id, {
                        ...metadata,
                        moderation: { whoCanMute: 0, whoCanKick: 0, whoCanBan: 0 },
                    });
            }}>Owner-only moderation</button
        >
        <button
            onclick={() => {
                const id = roomSelection.selected?.objectId;
                if (id) {
                    roomUnits.removeUnit(id);
                    room.stage?.update.removeUser(id);
                }
            }}>Remove selected</button
        >
        <button onclick={() => room.close()}>Leave room</button>
        <button onclick={() => room.stage?.camera.panBy(0, -200)}>Top edge</button>
        <button onclick={openRoom}>New room</button>
        <button
            onclick={() =>
                friends.receiveRequests([
                    { playerId: 2, name: 'Bob', figure: units[1].figure },
                ])}>Incoming request from Bob</button
        >
        <button onclick={() => friends.updateFriend(2, true)}
            >Bob accepts request</button
        >
        <button
            onclick={() => {
                pending.clear();
                friends.reset();
                friends.receiveFragment(1, 0, []);
                friends.receiveRequests([], true);
            }}>Reset friendships</button
        >
        <span>Visit {visits}; {action}</span>
        {#if error}<span role="alert">{error}</span>{/if}
    </div>
    {#key room.stage}{#if room.isInRoom}<div
                class="absolute bottom-3 left-1/2 -translate-x-1/2"
            >
                <ChatInput />
            </div>{/if}{/key}
</div>
