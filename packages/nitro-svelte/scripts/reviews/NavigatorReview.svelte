<script lang="ts">
    import {
        NavigatorActionAllowedType,
        NavigatorViewModeType,
        RoomDoorModeEnum,
        RoomTradeModeEnum,
    } from '@nitrodevco/nitro-api';
    import NavigatorView from '../../src/features/navigator/NavigatorView.svelte';
    import { navigator } from '../../src/features/navigator/navigator.state.svelte';
    import { socket } from '../../src/runtime/net/socket.svelte';
    import type { NavigatorRoom } from '../../src/features/navigator/navigatorRoom';
    let visible = $state(true);
    let requests = $state(0);
    const rooms: NavigatorRoom[] = [
        'Socket Room 125',
        'A very long room name that should truncate within the row',
        'Quiet garden',
        'Trading plaza',
    ].map((name, index) => ({
        roomId: index + 1,
        name,
        description:
            'A place to meet friends, chat and explore. Room information should remain readable.',
        ownerId: 42,
        ownerName: 'Frank',
        showOwner: true,
        doorMode: index === 2 ? RoomDoorModeEnum.Locked : RoomDoorModeEnum.Open,
        population: [0, 200, 100, 24][index],
        playersMax: 25,
        tradeMode: RoomTradeModeEnum.Everyone,
        ranking: 123,
        tags: ['chat', 'friends'],
        officialPictureRef: '',
        groupId: -1,
        groupName: '',
        groupBadgeCode: '',
        eventName: '',
        eventDescription: '',
        hasEvent: false,
    }));
    const respond = () =>
        navigator.setSearchResult('hotel_view', '', [
            {
                searchCode: 'popular',
                title: 'Popular rooms',
                actionAllowed: NavigatorActionAllowedType.Expanded,
                forceClosed: false,
                viewMode: NavigatorViewModeType.Rows,
                rooms,
            },
            {
                searchCode: 'recommended',
                title: 'Recommended rooms',
                actionAllowed: NavigatorActionAllowedType.Expanded,
                forceClosed: false,
                viewMode: NavigatorViewModeType.Tiles,
                rooms: rooms.slice(0, 3),
            },
        ]);
    socket.send = () => {
        requests += 1;
    };
    socket.phase = 'ready';
    respond();
</script>

<div class="fixed inset-0 bg-[#273c46]"></div>
<div class="absolute top-3 left-3 z-[100000] flex gap-3 bg-white p-2 text-black">
    <button onclick={() => (visible = !visible)}
        >{visible ? 'Close fixture' : 'Reopen fixture'}</button
    >
    <button onclick={respond}>Deliver results</button>
    <span>Requests: {requests}</span>
</div>
{#if visible}<NavigatorView />{/if}
