import { RoomObjectCategoryEnum, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import {
    GetGuildFurniContextMenuInfoComposer,
    type GuildFurniContextMenuInfoMessageType,
} from '@nitrodevco/nitro-packets';
import { openGroupForum } from '#base/features/forums/api';
import { joinFromFurniture } from '#base/features/groups/api';
import { socket } from '#base/runtime/net/socket.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { room } from './room.state.svelte';

const floor = RoomObjectCategoryEnum.Floor;
export class RoomGuildFurniture {
    menu = $state.raw<GuildFurniContextMenuInfoMessageType>();
    private pending?: {
        objectId: number;
        instanceId: number;
        guildId: number;
        openForum: boolean;
        requestedAt: number;
    };

    constructor() {
        roomScope.onReset(() => this.close());
    }

    inspect(objectId: number, openForum = false): boolean {
        const handle = room.stage?.objects.get(floor, objectId);
        if (!handle) return false;
        const guildId = handle.getModelValue<number>(
            RoomObjectVariableEnum.FurnitureGuildCustomizedGuildId,
        );
        if (!guildId || guildId <= 0) return false;
        if (
            openForum &&
            handle.getModelValue<string>(
                RoomObjectVariableEnum.FurnitureInternalLink,
            ) !==
                'groupforum/' + guildId
        )
            return false;
        this.menu = undefined;
        if (
            this.pending?.objectId === objectId &&
            this.pending.instanceId === handle.instanceId &&
            this.pending.guildId === guildId &&
            Date.now() - this.pending.requestedAt < 5000
        ) {
            this.pending.openForum ||= openForum;
            return true;
        }
        this.pending = {
            objectId,
            instanceId: handle.instanceId,
            guildId,
            openForum,
            requestedAt: Date.now(),
        };
        socket.send(new GetGuildFurniContextMenuInfoComposer({ objectId, guildId }));
        return true;
    }

    receive(data: GuildFurniContextMenuInfoMessageType): void {
        const pending = this.pending;
        if (
            !pending ||
            pending.objectId !== data.objectId ||
            pending.guildId !== data.guildId ||
            room.stage?.objects.get(floor, data.objectId)?.instanceId !==
                pending.instanceId
        )
            return;
        this.pending = undefined;
        if (pending.openForum && data.guildHasReadableForum)
            openGroupForum(data.guildId);
        else this.menu = data;
    }

    act(action: 'join' | 'home' | 'forum'): void {
        const info = this.menu;
        if (!info) return;
        this.close();
        if (action === 'join' && !info.userIsMember) joinFromFurniture(info.guildId);
        if (action === 'home' && info.guildHomeRoomId !== room.id)
            room.enter(info.guildHomeRoomId);
        if (action === 'forum' && info.guildHasReadableForum)
            openGroupForum(info.guildId);
    }

    close(objectId?: number): void {
        if (objectId === undefined || objectId === this.menu?.objectId)
            this.menu = undefined;
        if (objectId === undefined || objectId === this.pending?.objectId)
            this.pending = undefined;
    }
}

export const roomGuildFurniture = new RoomGuildFurniture();
