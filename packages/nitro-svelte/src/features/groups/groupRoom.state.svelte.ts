import {
    GetHabboGroupDetailsComposer,
    type HabboGroupDetailsMessageType,
} from '@nitrodevco/nitro-packets';
import { room } from '#base/features/room/api';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';

/** The group attached to this visit can differ from the group open in the browser. */
export class GroupRoomState {
    detail = $state.raw<HabboGroupDetailsMessageType>();
    private target?: { roomId: number; guildId: number };
    private readonly reads = new TimerBag();
    private waiting = false;

    describe(roomId: number, guildId: number): void {
        if (roomId !== room.id) return;
        if (guildId <= 0) {
            this.reset();
            return;
        }
        if (this.target?.roomId !== roomId || this.target.guildId !== guildId) {
            this.reset();
            this.target = { roomId, guildId };
        }
        this.refresh(guildId);
    }

    refresh(guildId: number): void {
        const target = this.target;
        if (
            !target ||
            target.guildId !== guildId ||
            target.roomId !== room.id ||
            this.waiting
        )
            return;
        this.waiting = true;
        socket.send(new GetHabboGroupDetailsComposer({ guildId, openDetails: false }));
        this.reads.timeout(() => {
            this.waiting = false;
            if (this.target === target && room.id === target.roomId)
                socket.send(
                    new GetHabboGroupDetailsComposer({ guildId, openDetails: false }),
                );
        }, 10000);
    }

    receive(data: HabboGroupDetailsMessageType): void {
        if (
            !this.target ||
            data.guildId !== this.target.guildId ||
            data.roomId !== this.target.roomId ||
            data.roomId !== room.id
        )
            return;
        this.reads.disposeAll();
        this.waiting = false;
        this.detail = data.isGuild ? data : undefined;
    }

    deactivated(guildId: number): void {
        if (this.target?.guildId === guildId) this.reset();
    }

    reset(): void {
        this.reads.disposeAll();
        this.waiting = false;
        this.target = undefined;
        this.detail = undefined;
    }
}

export const groupRoom = new GroupRoomState();
