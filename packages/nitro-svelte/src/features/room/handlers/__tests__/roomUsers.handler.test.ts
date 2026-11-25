import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    RoomObjectUserType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import {
    AvatarEffectMessage,
    DanceMessage,
    IncomingHeader,
    UserChangeMessage,
    UsersMessage,
    YouArePlayingGameMessage,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { room } from '../../room.state.svelte';
import { roomUnits } from '../../roomUnits.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import { roomUsersHandler } from '../roomUsers.handler.svelte';
import { packetBus } from './packetBus';

vi.mock('#base/runtime/net/listen.svelte', async () => {
    const { packetBus: bus } = await import('./packetBus');

    return {
        listen: (packet: unknown, handler: (data: object) => void) =>
            bus.register(packet, handler),
    };
});

const OWN_WEB_ID = 7;
const OWN_OBJECT_ID = 42;

/** One avatar row, as turbo-cloud's UsersMessageComposerSerializer writes a User. */
const usersFrame = (avatar: {
    webId: number;
    objectId: number;
}): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(1);
    writer.writeInt(avatar.webId);
    writer.writeString('Frank', true);
    writer.writeString('', true); // motto
    writer.writeString('hd-180-1', true);
    writer.writeInt(avatar.objectId);
    writer.writeInt(3); // x
    writer.writeInt(4); // y
    writer.writeString('0.0', true); // z
    writer.writeInt(2); // body rotation
    writer.writeInt(RoomObjectUserType.User);
    writer.writeString('m', true);
    writer.writeInt(0); // groupId
    writer.writeInt(0); // groupStatus
    writer.writeString('', true); // groupName
    writer.writeString('', true); // swimFigure
    writer.writeInt(0); // activityPoints
    writer.writeByte(0); // isModerator

    return new EvaWireDataWrapper(
        IncomingHeader.UsersMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const twoIntFrame = (
    header: number,
    first: number,
    second: number,
): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(first);
    writer.writeInt(second);

    return new EvaWireDataWrapper(header, new BinaryReader(writer.getBuffer()));
};

const effectFrame = (
    objectId: number,
    effectId: number,
    delay: number,
): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(objectId);
    writer.writeInt(effectId);
    writer.writeInt(delay);

    return new EvaWireDataWrapper(
        IncomingHeader.AvatarEffectMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const playingGameFrame = (isPlaying: boolean): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeByte(isPlaying ? 1 : 0);

    return new EvaWireDataWrapper(
        IncomingHeader.YouArePlayingGameMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const engineCalls: { kind: string; args: unknown[] }[] = [];

const record =
    (kind: string) =>
    (...args: unknown[]): boolean => {
        engineCalls.push({ kind, args });

        return true;
    };

const fakeStage = {
    dispose: () => undefined,
    update: {
        addUser: record('addUser'),
        updateUserOwn: record('updateUserOwn'),
        updateUserFigure: record('updateUserFigure'),
        updateUserAction: record('updateUserAction'),
        updateUserEffect: record('updateUserEffect'),
    },
} as unknown as RoomStage;

beforeEach(() => {
    packetBus.reset();
    engineCalls.length = 0;

    user.setUserInfo({ ...user.info, userId: OWN_WEB_ID });
    room.stage = fakeStage;

    roomUsersHandler();
});

afterEach(() => {
    roomScope.reset();
    user.reset();
});

describe('room users handler', () => {
    it.each([-1, 84])('applies a live achievement score to room object %i', id => {
        const own = id === -1;
        const objectId = own ? OWN_OBJECT_ID : id;
        packetBus.deliver(
            UsersMessage,
            usersFrame({ webId: own ? OWN_WEB_ID : 8, objectId }),
        );
        const frame = new BinaryWriter()
            .writeInt(id)
            .writeString('hd-180-1', true)
            .writeString('m', true)
            .writeString('', true)
            .writeInt(20);
        packetBus.deliver(
            UserChangeMessage,
            new EvaWireDataWrapper(
                IncomingHeader.UserChangeMessage,
                new BinaryReader(frame.getBuffer()),
            ),
        );
        expect(roomUnits.unit(objectId)?.activityPoints).toBe(20);
    });

    it('turns a dance packet into the avatar action that drives the animation', () => {
        packetBus.deliver(
            DanceMessage,
            twoIntFrame(IncomingHeader.DanceMessage, OWN_OBJECT_ID, 3),
        );

        expect(engineCalls).toContainEqual({
            kind: 'updateUserAction',
            args: [OWN_OBJECT_ID, RoomObjectVariableEnum.FigureDance, 3],
        });
    });

    it('passes an effect through with its delay', () => {
        packetBus.deliver(
            UsersMessage,
            usersFrame({ webId: OWN_WEB_ID, objectId: OWN_OBJECT_ID }),
        );
        packetBus.deliver(AvatarEffectMessage, effectFrame(OWN_OBJECT_ID, 12, 250));

        expect(engineCalls).toContainEqual({
            kind: 'updateUserEffect',
            args: [OWN_OBJECT_ID, 12, 250],
        });
        expect(roomUnits.unit(OWN_OBJECT_ID)?.effectId).toBe(12);
        packetBus.deliver(AvatarEffectMessage, effectFrame(OWN_OBJECT_ID, 0, 250));
        expect(roomUnits.unit(OWN_OBJECT_ID)?.effectId).toBe(0);
        roomScope.reset();
        expect(roomUnits.unit(OWN_OBJECT_ID)).toBeUndefined();
    });

    it('marks the own avatar as playing, since the packet names no object', () => {
        packetBus.deliver(YouArePlayingGameMessage, playingGameFrame(true));

        // nothing has said which unit is ours yet
        expect(engineCalls).toHaveLength(0);

        packetBus.deliver(
            UsersMessage,
            usersFrame({ webId: OWN_WEB_ID, objectId: OWN_OBJECT_ID }),
        );

        expect(roomUnits.ownObjectId).toBe(OWN_OBJECT_ID);

        packetBus.deliver(YouArePlayingGameMessage, playingGameFrame(true));

        expect(engineCalls).toContainEqual({
            kind: 'updateUserAction',
            args: [OWN_OBJECT_ID, RoomObjectVariableEnum.IsPlayingGame, 1],
        });
    });

    it('goes quiet once its subscriptions are released', () => {
        expect(packetBus.openSubscriptions).toBeGreaterThan(0);

        packetBus.releaseAll();

        expect(packetBus.openSubscriptions).toBe(0);

        packetBus.deliver(
            DanceMessage,
            twoIntFrame(IncomingHeader.DanceMessage, OWN_OBJECT_ID, 3),
        );

        expect(engineCalls).toHaveLength(0);
    });
});
