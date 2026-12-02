import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    RoomControllerLevelEnum,
} from '@nitrodevco/nitro-api';
import {
    IncomingHeader,
    YouAreControllerMessage,
    YouAreNotControllerMessage,
    YouAreOwnerMessage,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { room } from '../../room.state.svelte';
import { roomBuild } from '../../roomBuild.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import { roomRightsHandler } from '../roomRights.handler.svelte';
import { packetBus } from './packetBus';

vi.mock('#base/runtime/net/listen.svelte', async () => {
    const { packetBus: bus } = await import('./packetBus');

    return {
        listen: (packet: unknown, handler: (data: object) => void) =>
            bus.register(packet, handler),
    };
});

const ROOM_ID = 1;

const controllerFrame = (level: RoomControllerLevelEnum): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(ROOM_ID);
    writer.writeInt(level);

    return new EvaWireDataWrapper(
        IncomingHeader.YouAreControllerMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const roomIdFrame = (header: number): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(ROOM_ID);

    return new EvaWireDataWrapper(header, new BinaryReader(writer.getBuffer()));
};

const emptyFrame = (header: number): IMessageDataWrapper =>
    new EvaWireDataWrapper(header, new BinaryReader(new BinaryWriter().getBuffer()));

beforeEach(() => {
    packetBus.reset();

    roomRightsHandler();
});

afterEach(() => {
    roomScope.reset();
});

describe('room rights handler', () => {
    it('records the granted controller level and opens decorating with it', () => {
        expect(roomBuild.canDecorate).toBe(false);

        packetBus.deliver(
            YouAreControllerMessage,
            controllerFrame(RoomControllerLevelEnum.GuildAdmin),
        );

        expect(room.controllerLevel).toBe(RoomControllerLevelEnum.GuildAdmin);
        expect(roomBuild.canDecorate).toBe(true);
    });

    it.each([
        [RoomControllerLevelEnum.None, false],
        [RoomControllerLevelEnum.Guest, true],
    ] as const)(
        'uses the room controller level %i for decorating',
        (level, canDecorate) => {
            packetBus.deliver(YouAreControllerMessage, controllerFrame(level));
            expect(roomBuild.canDecorate).toBe(canDecorate);
        },
    );

    it('takes rights away again, and ownership stands on its own packet', () => {
        packetBus.deliver(
            YouAreControllerMessage,
            controllerFrame(RoomControllerLevelEnum.RoomOwner),
        );
        packetBus.deliver(
            YouAreOwnerMessage,
            roomIdFrame(IncomingHeader.YouAreOwnerMessage),
        );

        expect(room.isOwner).toBe(true);

        packetBus.deliver(
            YouAreNotControllerMessage,
            emptyFrame(IncomingHeader.YouAreNotControllerMessage),
        );

        expect(room.controllerLevel).toBe(RoomControllerLevelEnum.None);
        // the owner flag is a separate announcement and is not implied away
        expect(roomBuild.canDecorate).toBe(true);
    });

    it('hands nothing on to the next room, and goes quiet when released', () => {
        packetBus.deliver(
            YouAreControllerMessage,
            controllerFrame(RoomControllerLevelEnum.RoomOwner),
        );

        roomScope.reset();

        expect(room.controllerLevel).toBe(RoomControllerLevelEnum.None);
        expect(room.isOwner).toBe(false);

        packetBus.releaseAll();

        expect(packetBus.openSubscriptions).toBe(0);

        packetBus.deliver(
            YouAreControllerMessage,
            controllerFrame(RoomControllerLevelEnum.RoomOwner),
        );

        expect(room.controllerLevel).toBe(RoomControllerLevelEnum.None);
    });
});
