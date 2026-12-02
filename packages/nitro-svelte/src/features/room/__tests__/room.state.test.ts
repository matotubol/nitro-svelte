import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
import { OpenFlatConnectionComposer, QuitComposer } from '@nitrodevco/nitro-packets';
import type * as NitroRenderer from '@nitrodevco/nitro-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config } from '#base/runtime/config/config.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import type * as RoomPolicyModule from '../policy/RoomPolicy';
import { room } from '../room.state.svelte';

/*
 * The session handshake fires from an $effect, which vitest never runs — this package is
 * transformed through Vite's SSR pipeline, where the Svelte compiler drops effects. What
 * the effect leans on is the epoch guard, and that is plain state: it is pinned here.
 */

/* Room lifetime here is the enter composer and nothing else; the engine graph and the
   behaviour modules are stood down so the handshake can be driven in node. The fake
   stage parses any floor plan except the 'THROW' sentinel, which fails like a
   malformed model string does. */
const stageHost = vi.hoisted(() => ({
    events: { on: () => () => {} },
    createRoom: () => ({
        update: { setWorldType: () => {} },
        dispose: () => {},
        parseFloorPlan: (modelData: string) => {
            if (modelData === 'THROW') throw new Error('malformed model');
        },
    }),
    setActiveRoom: () => {},
}));

vi.mock('@nitrodevco/nitro-renderer', async importOriginal => ({
    ...(await importOriginal<typeof NitroRenderer>()),
    GetNitroStage: () => stageHost,
    GetRenderer: () => undefined,
}));

vi.mock('../policy/RoomPolicy', async importOriginal => ({
    ...(await importOriginal<typeof RoomPolicyModule>()),
    ROOM_POLICY_MODULES: [],
}));

const ROOM_ID = 4001;
const OTHER_ROOM_ID = 4002;

let sent: IOutgoingPacket<object>[] = [];

const entered = (): number[] =>
    sent
        .filter(packet => packet instanceof OpenFlatConnectionComposer)
        .map(packet => packet.compose()[0] as number);

beforeEach(() => {
    sent = [];

    vi.spyOn(socket, 'send').mockImplementation(packet => {
        sent.push(packet);
    });

    // a connection the previous test never served, so the guard starts unarmed
    socket.epoch += 1;

    // the visit the player is in, which is what a resumed session re-enters
    room.open(ROOM_ID);
});

afterEach(() => {
    vi.restoreAllMocks();
    room.close();
});

describe('RoomState session handshake', () => {
    it('serves one enter per connection epoch', () => {
        room.resumeSession();
        room.resumeSession();

        expect(sent).toHaveLength(1);
        expect(sent[0]).toBeInstanceOf(OpenFlatConnectionComposer);
        expect(sent[0].compose()).toEqual([ROOM_ID, '', -1]);
    });

    it('enters again once the connection is a new one', () => {
        room.resumeSession();

        socket.epoch += 1;

        room.resumeSession();

        expect(entered()).toEqual([ROOM_ID, ROOM_ID]);
    });

    it('leaves a room change free to enter within the same epoch', () => {
        room.resumeSession();
        room.enter(OTHER_ROOM_ID);
        room.enter(OTHER_ROOM_ID);

        expect(entered()).toEqual([ROOM_ID, OTHER_ROOM_ID, OTHER_ROOM_ID]);
    });

    it('stays served across the room scope resetting under it', () => {
        room.resumeSession();

        roomScope.reset();

        room.resumeSession();

        expect(entered()).toEqual([ROOM_ID]);
    });

    it('replays the password that opened the room', () => {
        room.enter(OTHER_ROOM_ID, 'hunter2');
        room.open(OTHER_ROOM_ID);

        socket.epoch += 1;
        room.resumeSession();

        const last = sent[sent.length - 1];

        expect(last).toBeInstanceOf(OpenFlatConnectionComposer);
        expect(last.compose()).toEqual([OTHER_ROOM_ID, 'hunter2', -1]);
    });

    it('resumes a teleporter destination with its own credentials after an overlapping door request', () => {
        room.enter(OTHER_ROOM_ID, 'other-door-password');
        room.connect(ROOM_ID + OTHER_ROOM_ID);
        socket.epoch += 1;
        room.resumeSession();

        expect(sent.at(-1)?.compose()).toEqual([ROOM_ID + OTHER_ROOM_ID, '', -1]);
    });

    it('does not carry a password into a room the server forwarded us to', () => {
        room.enter(OTHER_ROOM_ID, 'hunter2');
        room.open(OTHER_ROOM_ID);

        // a server forward: open() with no enter() of ours in flight
        room.open(ROOM_ID);

        socket.epoch += 1;
        room.resumeSession();

        const last = sent[sent.length - 1];

        expect(last.compose()).toEqual([ROOM_ID, '', -1]);
    });
});

describe('RoomState phase machine', () => {
    it('reaches ready once the floor plan parses', () => {
        expect(room.phase).toBe('loading');

        room.setFloorPlan('model', 3.6);

        expect(room.phase).toBe('ready');
    });

    it('cancelEntry only unwinds a pending enter', () => {
        room.enter(OTHER_ROOM_ID);

        expect(room.phase).toBe('entering');

        room.cancelEntry();

        expect(room.phase).toBe('idle');

        room.open(OTHER_ROOM_ID);
        room.cancelEntry();

        expect(room.phase).toBe('loading');
    });

    it('a floor plan that cannot parse fails the visit instead of loading forever', () => {
        room.setFloorPlan('THROW', 3.6);

        expect(room.phase).toBe('failed');
    });

    it('leaving a failed visit quits and closes without a server round-trip', () => {
        room.setFloorPlan('THROW', 3.6);
        room.leave();

        expect(sent.some(packet => packet instanceof QuitComposer)).toBe(true);
        expect(room.phase).toBe('idle');
    });

    it('leave is a no-op before the room exists', () => {
        room.close();
        room.enter(OTHER_ROOM_ID);
        room.leave();

        expect(sent.some(packet => packet instanceof QuitComposer)).toBe(false);
    });
});

describe('RoomState initial entry hold', () => {
    afterEach(() => {
        config.set({});
    });

    const armForward = (): void => {
        config.set({ 'forward.type': 2, 'forward.id': ROOM_ID });
        room.armInitialEntry();
    };

    it('arms only when a forward room is configured', () => {
        armForward();

        expect(room.initialEntryPending).toBe(true);

        config.set({});
        room.armInitialEntry();

        expect(room.initialEntryPending).toBe(false);
    });

    it('survives open() and releases when the room is presentable', () => {
        armForward();
        room.open(OTHER_ROOM_ID);

        expect(room.initialEntryPending).toBe(true);

        room.setFloorPlan('model', 3.6);

        expect(room.initialEntryPending).toBe(false);
    });

    it('a denied entry releases the hold for the door prompts', () => {
        armForward();
        room.cancelEntry();

        expect(room.initialEntryPending).toBe(false);
    });

    it('a failed first room keeps the hold until leave', () => {
        armForward();
        room.setFloorPlan('THROW', 3.6);

        expect(room.initialEntryPending).toBe(true);

        room.leave();

        expect(room.initialEntryPending).toBe(false);
    });
});
