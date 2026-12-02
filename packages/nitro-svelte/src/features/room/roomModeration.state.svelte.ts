import type { IRoomModerationSettings } from '@nitrodevco/nitro-api';
import { connectionScope } from '#base/runtime/session/scopes';
import { room } from './room.state.svelte';

export type RoomModerationFacts = {
    readonly ownerId: number;
    readonly groupId: number;
    readonly moderation: IRoomModerationSettings;
    readonly canMute: boolean;
    readonly isGroupMember: boolean;
    readonly tradeType?: number;
};

const MAX_ROOMS = 64;

/** Shared room permissions metadata, including navigator results before entry. */
export class RoomModerationState {
    // Connection scoped: room entry resets roomScope after its metadata may arrive.
    private metadata: Readonly<Partial<Record<number, RoomModerationFacts>>> =
        $state.raw({});
    private roomOrder: number[] = [];

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    get current(): RoomModerationFacts | undefined {
        return room.id === undefined ? undefined : this.metadata[room.id];
    }

    isGroupRoom(roomId: number): boolean {
        return (this.metadata[roomId]?.groupId ?? 0) > 0;
    }

    setRoomMetadata(roomId: number, facts: RoomModerationFacts): void {
        this.roomOrder = this.roomOrder.filter(id => id !== roomId);
        this.roomOrder.push(roomId);
        const next = {
            ...this.metadata,
            [roomId]: { ...facts, moderation: { ...facts.moderation } },
        };
        if (this.roomOrder.length > MAX_ROOMS) {
            const evicted = this.roomOrder.shift();
            if (evicted !== undefined) delete next[evicted];
        }
        this.metadata = next;
    }

    reset(): void {
        this.metadata = {};
        this.roomOrder = [];
    }
}

export const roomModeration = new RoomModerationState();
