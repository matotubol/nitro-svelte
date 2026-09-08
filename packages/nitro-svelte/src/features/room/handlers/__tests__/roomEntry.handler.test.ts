import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    RoomDoorModeEnum,
} from '@nitrodevco/nitro-api';
import {
    CantConnectMessage,
    DoorbellMessage,
    FlatAccessDeniedMessage,
    FlatAccessibleMessage,
    GenericErrorCode,
    GenericErrorMessage,
    IncomingHeader,
    RoomEntryInfoMessage,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { roomEntry } from '../../roomEntry.state.svelte';
import { room } from '../../room.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';

import { roomEntryHandler } from '../roomEntry.handler.svelte';
import { packetBus } from './packetBus';

vi.mock('#base/runtime/net/listen.svelte', async () => {
    const { packetBus: bus } = await import('./packetBus');

    return {
        listen: (packet: unknown, handler: (data: object) => void) =>
            bus.register(packet, handler),
    };
});

const ROOM_ID = 42;
const OWN_USER_ID = 7;
const OTHER_USER_ID = 8;

const target = (doorMode: RoomDoorModeEnum, ownerId = OTHER_USER_ID) => ({
    roomId: ROOM_ID,
    name: 'A locked room',
    ownerId,
    doorMode,
});

/*
 * The door packets are told apart ONLY by whether the username is empty: empty means the
 * packet is about our own attempt, a name means it is about somebody else's.
 */
const doorFrame = (
    header: number,
    username: string,
    withRoomId: boolean,
): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    if (withRoomId) writer.writeInt(ROOM_ID);

    writer.writeString(username);

    return new EvaWireDataWrapper(header, new BinaryReader(writer.getBuffer()));
};

const genericErrorFrame = (errorCode: number): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(errorCode);

    return new EvaWireDataWrapper(
        IncomingHeader.GenericErrorMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const cantConnectFrame = (): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(1);
    writer.writeString('');

    return new EvaWireDataWrapper(
        IncomingHeader.CantConnectMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const roomEntryInfoFrame = (): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(ROOM_ID);
    // isOwner, as a wire boolean byte
    writer.writeByte(0);

    return new EvaWireDataWrapper(
        IncomingHeader.RoomEntryInfoMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

beforeEach(() => {
    packetBus.reset();
    user.setUserInfo({ ...user.info, userId: OWN_USER_ID });

    roomEntryHandler();
});

afterEach(() => {
    connectionScope.reset();
});

describe('room entry handler', () => {
    it('walks straight into an open room without prompting', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Open));

        expect(roomEntry.isPrompting).toBe(false);
        expect(room.phase).toBe('entering');
    });

    it('never stops the owner at their own door', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked, OWN_USER_ID));

        expect(roomEntry.isPrompting).toBe(false);
        expect(room.phase).toBe('entering');
    });

    it('asks for a password before connecting at all', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Password));

        expect(roomEntry.doorPhase).toBe('password');
        // nothing is sent until the prompt is answered
        expect(room.phase).toBe('idle');
    });

    it('rings the bell and follows the answer through', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked));

        expect(roomEntry.doorPhase).toBe('ringing');
        expect(room.phase).toBe('entering');

        packetBus.deliver(
            DoorbellMessage,
            doorFrame(IncomingHeader.DoorbellMessage, '', false),
        );

        expect(roomEntry.doorPhase).toBe('waiting');

        packetBus.deliver(
            FlatAccessDeniedMessage,
            doorFrame(IncomingHeader.FlatAccessDeniedMessage, '', true),
        );

        expect(roomEntry.doorPhase).toBe('noAnswer');
    });

    it('drops the prompt the moment we are let in', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked));

        packetBus.deliver(
            FlatAccessibleMessage,
            doorFrame(IncomingHeader.FlatAccessibleMessage, '', true),
        );

        expect(roomEntry.isPrompting).toBe(false);
    });

    it('reads a wrong password out of the generic error channel', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Password));
        roomEntry.submitPassword('nope');

        expect(roomEntry.doorPhase).toBe('waiting');

        packetBus.deliver(
            GenericErrorMessage,
            genericErrorFrame(GenericErrorCode.InvalidPassword),
        );

        expect(roomEntry.doorPhase).toBe('wrongPassword');
    });

    it('ignores generic errors that are not about the door', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Password));

        packetBus.deliver(
            GenericErrorMessage,
            genericErrorFrame(GenericErrorCode.RoomKicked),
        );

        expect(roomEntry.doorPhase).toBe('password');
    });

    it('routes a named knock to the answerer list, not to our own prompt', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked));

        packetBus.deliver(
            DoorbellMessage,
            doorFrame(IncomingHeader.DoorbellMessage, 'frank', false),
        );

        expect(roomEntry.knocks).toEqual(['frank']);
        // our own attempt is untouched by somebody else's knock
        expect(roomEntry.doorPhase).toBe('ringing');

        packetBus.deliver(
            FlatAccessibleMessage,
            doorFrame(IncomingHeader.FlatAccessibleMessage, 'frank', true),
        );

        expect(roomEntry.knocks).toEqual([]);
        expect(roomEntry.doorPhase).toBe('ringing');
    });

    it('declines a door answer that arrives after the prompt was dismissed', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked));
        roomEntry.clearDoor();

        packetBus.deliver(CantConnectMessage, cantConnectFrame());

        expect(roomEntry.doorPhase).toBe('none');
    });

    it('spends the prompt and the knocks on arrival', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked));
        roomEntry.addKnock('frank');

        packetBus.deliver(RoomEntryInfoMessage, roomEntryInfoFrame());

        expect(roomEntry.isPrompting).toBe(false);
        expect(roomEntry.knocks).toEqual([]);
    });

    it('hands nothing on to the next connection, and goes quiet when released', () => {
        roomEntry.visit(target(RoomDoorModeEnum.Locked));

        connectionScope.reset();

        expect(roomEntry.isPrompting).toBe(false);

        packetBus.releaseAll();

        expect(packetBus.openSubscriptions).toBe(0);

        roomEntry.visit(target(RoomDoorModeEnum.Locked));
        packetBus.deliver(
            DoorbellMessage,
            doorFrame(IncomingHeader.DoorbellMessage, '', false),
        );

        expect(roomEntry.doorPhase).toBe('ringing');
    });
});
