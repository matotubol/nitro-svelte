import type { RoomDoorModeEnum } from '@nitrodevco/nitro-api';
import { RoomDoorModeEnum as DoorMode } from '@nitrodevco/nitro-api';
import { GetGuestRoomComposer, LetUserInComposer } from '@nitrodevco/nitro-packets';

import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';
import { user } from '#base/features/user/api';
import { room } from './room.state.svelte';

/*
 * Where a locked-room entry attempt currently sits. A client phase, not a wire
 * value, so it is a string union like RoomPhase rather than an enum.
 *
 *   ringing  — the bell is rung and the connect is out; the server has not spoken
 *   waiting  — the server confirmed somebody in the room has to answer
 */
export type RoomDoorPhase =
    | 'none'
    | 'ringing'
    | 'waiting'
    | 'noAnswer'
    | 'password'
    | 'wrongPassword'
    | 'unavailable';

/*
 * The room a door prompt is negotiating entry to. App-local on purpose: IRoomInfo is a
 * wire shape and stops at the handler (CONTRIBUTION.md, "How Svelte and packets fit together"). Any
 * record with these four fields will do, which is how the navigator hands its own
 * result rows straight over without core ever importing a feature.
 */
export type RoomEntryTarget = {
    roomId: number;
    name: string;
    ownerId: number;
    doorMode: RoomDoorModeEnum;
};

/*
 * `HabboNavigator.goToPrivateRoom` — an open room is entered straight away, a doorbell
 * room parks on the bell until somebody answers, and a password room asks first. The
 * owner never gets stopped by their own door.
 *
 * This is core, not navigator state, because entry happens without the navigator: the
 * server forwards players into rooms unprompted, and everyone holding rights in a room
 * answers its bell whatever windows they have open. Connection-scoped — a door prompt
 * spans a room change, but never a re-authentication.
 */
export class RoomEntryState {
    doorPhase: RoomDoorPhase = $state('none');
    /** raw: replaced wholesale, never mutated field by field (rule 7) */
    doorRoom: RoomEntryTarget | undefined = $state.raw(undefined);
    /** names ringing the bell of a room we hold rights in, oldest first */
    knocks: string[] = $state([]);

    readonly isPrompting: boolean = $derived(
        this.doorPhase !== 'none' && !!this.doorRoom,
    );

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    // ---- actions ----

    /** The door checks belong here, not at the call site: every entry point makes them. */
    visit(target: RoomEntryTarget): void {
        if (target.ownerId === user.userId || target.doorMode === DoorMode.Open) {
            this.clearDoor();
            room.enter(target.roomId);

            return;
        }

        if (target.doorMode === DoorMode.Password) {
            this.doorRoom = target;
            this.doorPhase = 'password';

            return;
        }

        // locked and invisible both ring the bell and wait for an answer
        this.doorRoom = target;
        this.doorPhase = 'ringing';

        room.enter(target.roomId);
    }

    /** Retries the connect with whatever the prompt collected — '' re-rings the bell. */
    submitPassword(password: string): void {
        const target = this.doorRoom;

        if (!target) return;

        this.doorPhase = 'waiting';

        room.enter(target.roomId, password);
    }

    clearDoor(): void {
        this.doorRoom = undefined;
        this.doorPhase = 'none';
    }

    /** These flags identify the reply to its consumers. Only visit() opens a connection. */
    requestRoomInfo(roomId: number, purpose: 'entered' | 'forward'): void {
        socket.send(
            new GetGuestRoomComposer({
                roomId,
                enterRoom: purpose === 'entered',
                roomForward: purpose === 'forward',
            }),
        );
    }

    /*
     * The answerer's half. The server echoes the outcome to every answerer, so dropping
     * our own copy now only saves waiting on our own echo.
     */
    answerKnock(name: string, canEnter: boolean): void {
        socket.send(new LetUserInComposer({ name, canEnter }));

        this.removeKnock(name);
    }

    // ---- setters (the handler's surface) ----

    setDoorPhase(phase: RoomDoorPhase): void {
        // a door answer for a prompt we already dismissed is not ours to show
        if (!this.doorRoom) return;

        this.doorPhase = phase;
    }

    addKnock(name: string): void {
        if (this.knocks.includes(name)) return;

        this.knocks.push(name);
    }

    removeKnock(name: string): void {
        const index = this.knocks.indexOf(name);

        if (index >= 0) this.knocks.splice(index, 1);
    }

    clearKnocks(): void {
        this.knocks = [];
    }

    reset(): void {
        this.clearDoor();
        this.knocks = [];
    }
}

export const roomEntry = new RoomEntryState();
