import { beforeEach, expect, it, vi } from 'vitest';
import { SaveRoomSettingsComposer } from '@nitrodevco/nitro-packets';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { roomSettings, type RoomSettingsDraft } from '../roomSettings.state.svelte';
import type { RoomSettings } from '../roomSettings';
const send = vi.hoisted(() => vi.fn());
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send } }));
const settings: RoomSettings = {
    roomId: 42,
    name: 'Lounge',
    description: 'Friends',
    doorMode: 0,
    categoryId: 3,
    maxVisitors: 25,
    maxVisitorsLimit: 50,
    tags: ['chat'],
    tradeMode: 2,
    allowPets: true,
    allowFoodConsume: false,
    allowWalkThrough: true,
    hideWalls: false,
    advanced: {
        wallThickness: -1,
        floorThickness: 1,
        whoCanMute: 1,
        whoCanKick: 2,
        whoCanBan: 1,
        chatMode: 0,
        chatBubbleSize: 2,
        chatScrollUpFrequency: 1,
        chatFullHearRange: 14,
        chatFloodSensitivity: 0,
        allowNavigatorDynCats: true,
    },
};
const draft = (): RoomSettingsDraft => ({
    ...settings,
    password: '',
    advanced: { ...settings.advanced },
});
function open() {
    roomSettings.requestRoomSettings(42);
    roomSettings.setRoomSettings(settings);
    send.mockClear();
}
beforeEach(() => {
    roomSettings.closeRoomSettings();
    send.mockClear();
});
it('opens independently of Navigator and ignores other-room and post-close replies', () => {
    roomSettings.requestRoomSettings(42);
    expect(windows.isVisible('roomSettings')).toBe(true);
    expect(windows.isVisible('navigator')).toBe(false);
    roomSettings.setRoomSettings({ ...settings, roomId: 99 });
    expect(roomSettings.roomSettings).toBeUndefined();
    roomSettings.closeRoomSettings();
    roomSettings.setRoomSettings(settings);
    expect(roomSettings.roomSettings).toBeUndefined();
});
it('saves all settings, retains dynamic categories, and prevents duplicate submissions', () => {
    open();
    const edited = draft();
    edited.name = 'Renamed';
    edited.advanced.wallThickness = -2;
    roomSettings.saveRoomSettings(edited);
    roomSettings.saveRoomSettings(edited);
    expect(send).toHaveBeenCalledTimes(1);
    const packet = send.mock.lastCall?.[0];
    expect(packet).toBeInstanceOf(SaveRoomSettingsComposer);
    expect(packet.compose()).toEqual([
        42,
        'Renamed',
        'Friends',
        0,
        '',
        25,
        3,
        1,
        'chat',
        2,
        true,
        false,
        true,
        false,
        -2,
        1,
        1,
        2,
        1,
        0,
        2,
        1,
        14,
        0,
        true,
    ]);
    expect(settings.advanced.wallThickness).toBe(-1);
    roomSettings.saved(99);
    expect(roomSettings.saving).toBe(true);
    roomSettings.saved(42);
    expect(windows.isVisible('roomSettings')).toBe(true);
    expect(roomSettings.saving).toBe(false);
});
it('keeps the form on a matching error and permits retry', () => {
    open();
    roomSettings.saveRoomSettings(draft());
    roomSettings.setRoomSettingsError(7, 99);
    expect(roomSettings.saving).toBe(true);
    roomSettings.setRoomSettingsError(7, 42);
    expect(roomSettings.saving).toBe(false);
    expect(roomSettings.roomSettings).toEqual(settings);
    roomSettings.saveRoomSettings(draft());
    expect(send).toHaveBeenCalledTimes(2);
    expect(roomSettings.roomSettingsErrorCode).toBeUndefined();
});
it('rejects missing passwords, excessive capacity and invalid hearing ranges', () => {
    open();
    roomSettings.saveRoomSettings({ ...draft(), doorMode: 2 });
    roomSettings.saveRoomSettings({ ...draft(), maxVisitors: 100 });
    const invalid = draft();
    invalid.advanced.chatFullHearRange = NaN;
    roomSettings.saveRoomSettings(invalid);
    expect(send).not.toHaveBeenCalled();
});
it('cancel sends no changes and disconnect clears drafts and pending intent', () => {
    open();
    roomSettings.closeRoomSettings();
    expect(send).not.toHaveBeenCalled();
    open();
    connectionScope.reset();
    expect(roomSettings.requestedRoomId).toBeUndefined();
    expect(roomSettings.roomSettings).toBeUndefined();
    expect(windows.isVisible('roomSettings')).toBe(false);
});

it('sends a newer direct change while an earlier save is awaiting acknowledgement', () => {
    open();
    roomSettings.saveRoomSettings(draft());
    roomSettings.saveRoomSettings({ ...draft(), name: 'Next change' });
    expect(send).toHaveBeenCalledTimes(2);
    roomSettings.saved(42);
    expect(roomSettings.roomSettings).toBeDefined();
});
it('loads bans once per window and removes only server-confirmed unbans', () => {
    open();
    roomSettings.loadBannedUsers();
    roomSettings.loadBannedUsers();
    expect(send).toHaveBeenCalledTimes(1);
    roomSettings.setBannedUsers(99, [{ userId: 7, userName: 'Other room' }]);
    expect(roomSettings.bannedUsers).toEqual([]);
    roomSettings.setBannedUsers(42, [{ userId: 7, userName: 'Frank' }]);
    roomSettings.unban(8);
    expect(send).toHaveBeenCalledTimes(1);
    roomSettings.unban(7);
    expect(send.mock.lastCall?.[0].compose()).toEqual([7, 42]);
    expect(roomSettings.bannedUsers).toHaveLength(1);
    roomSettings.userUnbanned(99, 7);
    expect(roomSettings.bannedUsers).toHaveLength(1);
    roomSettings.userUnbanned(42, 7);
    expect(roomSettings.bannedUsers).toEqual([]);
});
