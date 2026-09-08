<script lang="ts">
    import RoomToolsPanel from '../../src/features/room/tools/components/RoomToolsPanel.svelte';
    import ChatHistoryView from '../../src/features/room/chat/components/ChatHistoryView.svelte';
    import { chat } from '../../src/features/room/chat/chat.state.svelte';
    import { AvatarGenderType, RoomObjectUserType } from '@nitrodevco/nitro-api';
    import '../../src/features/room/chat/chatBubbleStyles.css';
    import RoomSettingsView from '../../src/features/navigator/RoomSettingsView.svelte';
    import { roomSettings } from '../../src/features/navigator/settings/roomSettings.state.svelte';
    import { windows } from '../../src/runtime/windows/windows.state.svelte';
    import { socket } from '../../src/runtime/net/socket.svelte';
    import {
        GetRoomSettingsComposer,
        SaveRoomSettingsComposer,
        GetBannedUsersFromRoomComposer,
        UnbanUserFromRoomComposer,
    } from '@nitrodevco/nitro-packets';
    let lastSettingsAction = $state('Fixture: no live server connection');
    socket.send = packet => {
        lastSettingsAction = packet.constructor.name;
        if (packet instanceof GetRoomSettingsComposer)
            roomSettings.setRoomSettings({
                roomId: 1,
                name: 'Welcome Lounge',
                description: 'A place to meet friends and chat.',
                doorMode: 0,
                categoryId: -1,
                maxVisitors: 25,
                maxVisitorsLimit: 50,
                tags: ['chat', 'friends'],
                tradeMode: 2,
                allowPets: true,
                allowFoodConsume: false,
                allowWalkThrough: true,
                hideWalls: false,
                advanced: {
                    wallThickness: 0,
                    floorThickness: 0,
                    whoCanMute: 1,
                    whoCanKick: 2,
                    whoCanBan: 1,
                    chatMode: 0,
                    chatBubbleSize: 1,
                    chatScrollUpFrequency: 1,
                    chatFullHearRange: 14,
                    chatFloodSensitivity: 1,
                    allowNavigatorDynCats: true,
                },
            });
        if (packet instanceof SaveRoomSettingsComposer) {
            lastSettingsAction = `Saved fixture: ${packet.compose()[1]}`;
            roomSettings.saved(1);
        }
        if (packet instanceof GetBannedUsersFromRoomComposer)
            roomSettings.setBannedUsers(1, []);
        if (packet instanceof UnbanUserFromRoomComposer)
            roomSettings.userUnbanned(1, Number(packet.compose()[0]));
        return true;
    };
    let zoomLevel = $state(1);
    function addMessage() {
        chat.addEntry({
            objectId: 1,
            name: 'Frank',
            figure: '',
            gender: AvatarGenderType.Male,
            userType: RoomObjectUserType.User,
            text: `New message ${chat.historyEntries.length + 1}`,
            styleId: 0,
            kind: 'talk',
            location: undefined,
        });
    }
    chat.resetPreferences();
    chat.resetRoom();
    chat.enterHistoryRoom(1, 'Welcome Lounge');
    for (let index = 0; index < 80; index++) {
        if (index === 65) {
            chat.resetRoom();
            chat.enterHistoryRoom(2, 'The Rooftop');
        }
        chat.addEntry({
            objectId: 1,
            name: index % 2 ? 'Frank' : 'Alice',
            figure: '',
            gender: AvatarGenderType.Male,
            userType: RoomObjectUserType.User,
            text: `Message ${index + 1}: ${index % 3 ? 'Welcome to the room!' : 'A longer message to check wrapping in the chat history tray without cutting off any of the conversation.'}`,
            styleId: index % 2 ? 0 : 1,
            kind: index % 7 === 0 ? 'whisper' : index % 11 === 0 ? 'shout' : 'talk',
            location: undefined,
        });
    }
</script>

<main class="absolute inset-0 bg-black text-white">
    <p class="p-6 text-sm">Room tools appearance review</p>
    <button class="absolute top-6 right-6" onclick={addMessage}
        >Add received message</button
    >
    <p class="absolute top-14 right-6 text-xs" role="status">{lastSettingsAction}</p>
    {#if windows.isVisible('roomSettings')}<RoomSettingsView />{/if}
    <ChatHistoryView />
    <div class="absolute bottom-[55px] -left-[2px]">
        <RoomToolsPanel
            {zoomLevel}
            onSettings={() => roomSettings.requestRoomSettings(1)}
            onZoomIn={() => (zoomLevel = 1)}
            onZoomOut={() => (zoomLevel = 0.5)}
            onChatHistory={() => chat.toggleHistory()}
        />
    </div>
    <div
        class="absolute inset-x-0 bottom-0 h-[51px] border-t border-[#555] bg-[#24231e]"
    ></div>
</main>
