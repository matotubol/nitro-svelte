import { RoomDoorModeEnum, type RoomTradeModeEnum } from '@nitrodevco/nitro-api';
import {
    DeleteRoomComposer,
    GetRoomSettingsComposer,
    GetBannedUsersFromRoomComposer,
    UnbanUserFromRoomComposer,
    SaveRoomSettingsComposer,
} from '@nitrodevco/nitro-packets';
import { socket } from '#base/runtime/net/socket.svelte';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import type { RoomSettings } from './roomSettings';

/** The settings form's editable half; `advanced` rides along from the loaded record. */
export type RoomSettingsDraft = {
    name: string;
    description: string;
    doorMode: RoomDoorModeEnum;
    password: string;
    categoryId: number;
    maxVisitors: number;
    tags: string[];
    tradeMode: RoomTradeModeEnum;
    allowPets: boolean;
    allowFoodConsume: boolean;
    allowWalkThrough: boolean;
    hideWalls: boolean;
    advanced: RoomSettings['advanced'];
};

export class RoomSettingsState {
    roomSettings: RoomSettings | undefined = $state.raw(undefined);
    roomSettingsErrorCode: number | undefined = $state(undefined);
    requestedRoomId: number | undefined = $state(undefined);
    saving = $state(false);
    bannedUsers: { userId: number; userName: string }[] = $state.raw([]);
    private bansRequested = false;
    private lastSubmitted: string | undefined;

    constructor() {
        connectionScope.onReset(() => this.closeRoomSettings());
    }

    requestRoomSettings(roomId: number): void {
        if (!Number.isInteger(roomId) || roomId <= 0) return;
        this.closeRoomSettings();
        this.requestedRoomId = roomId;
        windows.show('roomSettings');
        socket.send(new GetRoomSettingsComposer({ roomId }));
    }

    saveRoomSettings(draft: RoomSettingsDraft): void {
        const settings = this.roomSettings;

        if (!settings) return;

        if (
            !draft.name.trim() ||
            (draft.doorMode === RoomDoorModeEnum.Password && !draft.password)
        )
            return;
        if (
            !Number.isInteger(draft.maxVisitors) ||
            draft.maxVisitors <= 0 ||
            draft.maxVisitors > (settings.maxVisitorsLimit || 100)
        )
            return;
        if (
            !Number.isInteger(draft.advanced.chatFullHearRange) ||
            draft.advanced.chatFullHearRange < 0 ||
            draft.advanced.chatFullHearRange > 100
        )
            return;
        const packet = new SaveRoomSettingsComposer({
            roomId: settings.roomId,
            roomName: draft.name,
            roomDescription: draft.description,
            doorMode: draft.doorMode,
            password: draft.password,
            maxVisitors: draft.maxVisitors,
            categoryId: draft.categoryId,
            tags: draft.tags,
            tradeMode: draft.tradeMode,
            allowPets: draft.allowPets,
            allowFoodConsume: draft.allowFoodConsume,
            allowWalkThrough: draft.allowWalkThrough,
            hideWalls: draft.hideWalls,
            ...draft.advanced,
        });
        const signature = JSON.stringify(packet.compose());
        if (signature === this.lastSubmitted) return;
        this.saving = true;
        this.roomSettingsErrorCode = undefined;
        this.lastSubmitted = signature;
        socket.send(packet);
    }

    loadBannedUsers(): void {
        if (!this.roomSettings || this.bansRequested) return;
        this.bansRequested = true;
        socket.send(
            new GetBannedUsersFromRoomComposer({ roomId: this.roomSettings.roomId }),
        );
    }
    setBannedUsers(
        roomId: number,
        users: { userId: number; userName: string }[],
    ): void {
        if (roomId === this.requestedRoomId) this.bannedUsers = [...users];
    }
    unban(userId: number): void {
        if (
            !this.roomSettings ||
            !this.bannedUsers.some(user => user.userId === userId)
        )
            return;
        socket.send(
            new UnbanUserFromRoomComposer({ roomId: this.roomSettings.roomId, userId }),
        );
    }
    userUnbanned(roomId: number, userId: number): void {
        if (roomId === this.requestedRoomId)
            this.bannedUsers = this.bannedUsers.filter(user => user.userId !== userId);
    }

    deleteRoom(): void {
        const settings = this.roomSettings;

        if (!settings) return;

        socket.send(new DeleteRoomComposer({ roomId: settings.roomId }));

        this.closeRoomSettings();
    }

    closeRoomSettings(): void {
        this.bannedUsers = [];
        this.bansRequested = false;
        this.lastSubmitted = undefined;
        this.requestedRoomId = undefined;
        this.saving = false;
        windows.hide('roomSettings');
        this.roomSettings = undefined;
        this.roomSettingsErrorCode = undefined;
    }

    setRoomSettings(settings: RoomSettings): void {
        if (settings.roomId !== this.requestedRoomId || this.roomSettings) return;
        this.roomSettings = settings;
        this.roomSettingsErrorCode = undefined;
    }
    saved(roomId: number): void {
        if (roomId === this.requestedRoomId) this.saving = false;
    }
    setRoomSettingsError(code: number, roomId = this.requestedRoomId): void {
        if (roomId !== this.requestedRoomId || roomId === undefined) return;
        this.saving = false;
        this.lastSubmitted = undefined;
        this.roomSettingsErrorCode = code;
    }
}
export const roomSettings = new RoomSettingsState();
