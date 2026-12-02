import { RoomObjectCategoryEnum, Short } from '@nitrodevco/nitro-api';
import {
    IncomingHeader,
    OpenFlatConnectionComposer,
    TeleporterReadyComposer,
} from '@nitrodevco/nitro-packets';
import type * as NitroRenderer from '@nitrodevco/nitro-renderer';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { config } from '#base/runtime/config/config.state.svelte';
import { incomingPacketFor } from '#base/runtime/net/packetRegistry';
import { socket } from '#base/runtime/net/socket.svelte';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import { connectionScope } from '#base/runtime/session/scopes';

import { room } from '../../room.state.svelte';
import { packetBus } from './packetBus';
import { mountRoomLifecycle } from './roomLifecycleHarness.svelte';

const frames = vi.hoisted(() => new Set<() => void>());
const stageHost = vi.hoisted(() => ({
    events: {
        on: (_name: 'frame', cb: () => void) => {
            frames.add(cb);
            return () => frames.delete(cb);
        },
    },
    createRoom: vi.fn((id: number) => ({
        id,
        objects: {
            get: vi.fn<
                (
                    _category: RoomObjectCategoryEnum,
                    _id: number,
                ) => { isReady: boolean } | undefined
            >(),
        },
        dispose: vi.fn(),
        parseFloorPlan: vi.fn(),
        update: {
            setWorldType: vi.fn(),
            setEntryTile: vi.fn(),
            setStackingHeightMap: vi.fn(),
            setPlaneVisibility: vi.fn(),
            setPlaneThickness: vi.fn(),
        },
    })),
    setActiveRoom: vi.fn(),
}));

vi.mock('@nitrodevco/nitro-renderer', async importOriginal => ({
    ...(await importOriginal<typeof NitroRenderer>()),
    GetNitroStage: () => stageHost,
}));

vi.mock('../../policy/RoomPolicy', () => ({
    ROOM_POLICY_MODULES: [],
    RoomPolicy: class {
        dispose(): void {}
    },
}));

vi.mock('#base/runtime/net/listen.svelte', async () => {
    const { packetBus: bus } = await import('./packetBus');

    return {
        listen: (packet: unknown, handler: (data: object) => void) =>
            bus.register(packet, handler),
    };
});

// Exercise real framing, header registration and parsers, including Turbo's 2244.
const deliver = (header: number, fields: Parameters<typeof encodePacket>[1]): void => {
    const packet = incomingPacketFor(header);

    if (!packet) throw new Error(`Unregistered header ${header}`);

    const decoded = decodePackets(encodePacket(header, fields));

    expect(decoded.malformed).toBe(false);
    expect(decoded.wrappers).toHaveLength(1);
    packetBus.deliver(packet, decoded.wrappers[0]);
};

const ready = (roomId = 42, worldType = 'model_a'): void =>
    deliver(2244, [worldType, roomId]);
const connect = (roomId = 42): void =>
    deliver(IncomingHeader.OpenConnectionMessage, [roomId]);
const floorPlan = (): void =>
    deliver(IncomingHeader.FloorHeightMapMessage, [false, 3, '00\r00', 0]);
const currentStage = () => stageHost.createRoom.mock.results.at(-1)!.value;

let unmount: () => void;

beforeEach(() => {
    room.close();
    vi.clearAllMocks();
    packetBus.reset();
    socket.phase = 'idle';
    vi.spyOn(socket, 'send').mockImplementation(() => {});
    unmount = mountRoomLifecycle();
    flushSync();
});

afterEach(() => {
    unmount();
    packetBus.releaseAll();
    room.close();
    config.set({});
    vi.restoreAllMocks();
});

describe('room readiness lifecycle', () => {
    it('waits for RoomReady to create the stage and for the floor plan to release the boot hold', () => {
        config.set({ 'forward.type': 2, 'forward.id': 42 });
        room.armInitialEntry();
        connect();

        expect(room.phase).toBe('entering');
        expect(room.id).toBe(42);
        expect(room.isInRoom).toBe(false);
        expect(stageHost.createRoom).not.toHaveBeenCalled();

        ready();

        expect(room.phase).toBe('loading');
        expect(room.initialEntryPending).toBe(true);
        expect(stageHost.createRoom).toHaveBeenCalledExactlyOnceWith(42);
        expect(currentStage().update.setWorldType).toHaveBeenCalledWith('model_a');

        floorPlan();

        expect(currentStage().parseFloorPlan).toHaveBeenCalledWith('00\r00', 3);
        expect(room.phase).toBe('ready');
        expect(room.initialEntryPending).toBe(false);
    });

    it('acknowledges the teleporter only after both destination objects have rendered', () => {
        connect();
        ready();
        floorPlan();
        const get = currentStage().objects.get;
        let doorReady = false;
        let avatarReady = false;
        get.mockImplementation((category: RoomObjectCategoryEnum, id: number) => {
            if (category === RoomObjectCategoryEnum.Floor && id === 21)
                return { isReady: doorReady };
            if (category === RoomObjectCategoryEnum.Unit && id === 7)
                return { isReady: avatarReady };
            return undefined;
        });
        const draw = () => frames.forEach(cb => cb());
        deliver(4304, [42, 21, 7, 'visit-a']);
        flushSync();
        draw();
        avatarReady = true;
        draw();
        doorReady = true;
        draw();
        expect(socket.send).not.toHaveBeenCalled();
        draw();
        draw();
        expect(socket.send).toHaveBeenCalledTimes(1);
        const reply = vi.mocked(socket.send).mock.calls[0]?.[0];
        expect(reply).toBeInstanceOf(TeleporterReadyComposer);
        expect(reply?.compose()).toEqual(['visit-a']);
        deliver(4304, [42, 21, 7, 'old-visit']);
        connect(43);
        flushSync();
        draw();
        expect(frames.size).toBe(0);
        expect(socket.send).toHaveBeenCalledTimes(1);
    });

    it('accepts Turbo stacking and decoration data after readiness without requesting another snapshot', () => {
        connect();
        ready();
        deliver(IncomingHeader.HeightMapMessage, [
            2,
            4,
            ...[0, 0, 0, 0].map(n => new Short(n)),
        ]);
        floorPlan();
        deliver(IncomingHeader.RoomVisualizationSettingsMessage, [true, 1, -1]);

        expect(currentStage().update.setStackingHeightMap).toHaveBeenCalledWith(
            2,
            2,
            [0, 0, 0, 0],
        );
        expect(currentStage().update.setPlaneVisibility).toHaveBeenCalledWith(false);
        expect(currentStage().update.setPlaneThickness).toHaveBeenCalledWith(2, 0.5);
        expect(socket.send).not.toHaveBeenCalled();
    });

    it('preserves spectator state between connection and readiness, and loaded state on repeated readiness', () => {
        connect();
        deliver(IncomingHeader.YouAreSpectatorMessage, [42]);
        ready();
        floorPlan();
        room.setOwner(true);
        const stage = currentStage();
        ready();

        expect(room.stage).toBe(stage);
        expect(room.phase).toBe('ready');
        expect(room.isSpectator).toBe(true);
        expect(room.isOwner).toBe(true);
        expect(stage.dispose).not.toHaveBeenCalled();
        expect(stageHost.createRoom).toHaveBeenCalledOnce();
    });

    it('starts a fresh visit on OpenConnection even when re-entering the same room', () => {
        connect();
        ready();
        room.setOwner(true);
        const previous = currentStage();
        connect();

        expect(previous.dispose).toHaveBeenCalledOnce();
        expect(room.stage).toBeUndefined();
        expect(room.isOwner).toBe(false);

        ready(42, 'model_b');

        expect(stageHost.createRoom).toHaveBeenCalledTimes(2);
        expect(currentStage()).not.toBe(previous);
        expect(currentStage().update.setWorldType).toHaveBeenCalledWith('model_b');
    });

    it('establishes and switches unsolicited sessions from RoomReady alone, and disposes on close', () => {
        ready();
        const previous = currentStage();
        ready(43, 'model_c');

        expect(previous.dispose).toHaveBeenCalledOnce();
        expect(room.id).toBe(43);
        expect(stageHost.setActiveRoom).toHaveBeenLastCalledWith(43);
        expect(currentStage().update.setWorldType).toHaveBeenCalledWith('model_c');

        deliver(IncomingHeader.CloseConnectionMessage, []);

        expect(currentStage().dispose).toHaveBeenCalledOnce();
        expect(room.id).toBeUndefined();
        expect(room.phase).toBe('idle');
    });

    it('retains the accepted password across readiness and reauthentication', () => {
        room.enter(42, 'hunter2');
        connect();
        ready();
        ready();
        connectionScope.reset();
        socket.epoch += 1;
        room.resumeSession();

        const packet = vi.mocked(socket.send).mock.calls.at(-1)![0];

        expect(packet).toBeInstanceOf(OpenFlatConnectionComposer);
        expect(packet.compose()).toEqual([42, 'hunter2', -1]);
        expect(room.stage).toBeUndefined();
        connect();
        ready();
        expect(room.phase).toBe('loading');
    });
});
