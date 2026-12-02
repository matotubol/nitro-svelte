import type {
    IncomingPacketConstructor,
    IMessageDataWrapper,
} from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import {
    ChatMessage,
    ShoutMessage,
    WhisperMessage,
    GetGuestRoomResultMessage,
    IncomingHeader,
    RemainingMutePeriodMessage,
    RespectNotificationMessage,
    UserRemoveMessage,
    UsersMessage,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { room } from '#base/features/room/room.state.svelte';
import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { playerBlocks } from '#base/features/user/playerBlocks.state.svelte';
import { roomUsersHandler } from '#base/features/room/handlers/roomUsers.handler.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import { chatHandler } from '../../handlers/chat.handler.svelte';
import { chat } from '../chat.state.svelte';
import { chatStyleFor } from '../chatStyles';

/*
 * `listen()` is an $effect, and vitest transforms this package through Vite's SSR
 * pipeline — where the Svelte compiler drops effects entirely, because they never run on
 * a server. So the primitive is replaced with a recording stand-in that hands back the
 * release function an $effect teardown would call. That keeps what this file is actually
 * about testable: which packets the handler takes, what it does with them, and that it
 * lets go of all of them.
 */
const bus = vi.hoisted(() => {
    const handlers = new Map<unknown, ((data: object) => void)[]>();
    const releases = new Set<() => void>();

    return {
        handlers,
        releases,
        reset: (): void => {
            handlers.clear();
            releases.clear();
        },
        register: (packet: unknown, handler: (data: object) => void): (() => void) => {
            handlers.set(packet, [...(handlers.get(packet) ?? []), handler]);

            const release = (): void => {
                releases.delete(release);

                handlers.set(
                    packet,
                    (handlers.get(packet) ?? []).filter(
                        existing => existing !== handler,
                    ),
                );
            };

            releases.add(release);

            return release;
        },
    };
});

vi.mock('#base/runtime/net/listen.svelte', () => ({
    listen: (packet: unknown, handler: (data: object) => void) =>
        bus.register(packet, handler),
}));

/*
 * The wire, byte for byte, as turbo-cloud's ChatMessageComposerSerializer writes it:
 * objectId, text, gesture, styleId, link count, links, trackingId. Encoding rather than
 * hand-rolling a ChatBody is the point — it is the only thing that catches the client
 * and the emulator disagreeing about field order.
 */
const chatFrame = (body: {
    objectId: number;
    text: string;
    gesture: number;
    styleId: number;
    trackingId: number;
}): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(body.objectId);
    writer.writeString(body.text, true);
    writer.writeInt(body.gesture);
    writer.writeInt(body.styleId);
    writer.writeInt(0);
    writer.writeInt(body.trackingId);

    return new EvaWireDataWrapper(
        IncomingHeader.ChatMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const usersFrame = (avatar: {
    webId: number;
    name: string;
    figure: string;
    objectId: number;
    gender: string;
}): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(1);
    writer.writeInt(avatar.webId);
    writer.writeString(avatar.name, true);
    writer.writeString('', true); // motto
    writer.writeString(avatar.figure, true);
    writer.writeInt(avatar.objectId);
    writer.writeInt(3); // x
    writer.writeInt(4); // y
    writer.writeString('0.0', true); // z
    writer.writeInt(2); // body rotation
    writer.writeInt(RoomObjectUserType.User);
    writer.writeString(avatar.gender, true);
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

const removeFrame = (objectId: number): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeString(String(objectId), true);

    return new EvaWireDataWrapper(
        IncomingHeader.UserRemoveMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const engineCalls: { kind: string; args: unknown[] }[] = [];

const record =
    (kind: string) =>
    (...args: unknown[]) => {
        engineCalls.push({ kind, args });

        return true;
    };

const fakeStage = {
    disposed: false,
    dispose: () => undefined,
    update: {
        addUser: record('addUser'),
        removeUser: record('removeUser'),
        updateUserOwn: record('updateUserOwn'),
        updateUserFigure: record('updateUserFigure'),
        updateUserAction: (objectId: number, action: string, value: number) =>
            engineCalls.push({
                kind: 'updateUserAction',
                args: [objectId, action, value],
            }),
        updateUserGesture: (objectId: number, gestureId: number) =>
            engineCalls.push({
                kind: 'updateUserGesture',
                args: [objectId, gestureId],
            }),
    },
    objects: {
        get: (category: RoomObjectCategoryEnum, objectId: number) => {
            engineCalls.push({ kind: 'objects.get', args: [category, objectId] });

            return category === RoomObjectCategoryEnum.Unit && objectId === 42
                ? { location: new Vector3d(3, 4, 0.5) }
                : undefined;
        },
    },
} as unknown as RoomStage;

const deliver = <T extends object>(
    packet: IncomingPacketConstructor<T>,
    wrapper: IMessageDataWrapper,
): void => {
    const parsed = new packet().parse(wrapper);

    for (const handler of bus.handlers.get(packet) ?? []) handler(parsed);
};

/** What an $effect teardown does when the feature unmounts. */
const releaseAll = (): void => {
    for (const release of [...bus.releases]) release();
};

beforeEach(() => {
    user.setIgnoredUsers([]);
    bus.reset();
    engineCalls.length = 0;

    room.stage = fakeStage;

    // both bridges, because unit identity is core state now: roomUsers.handler fills it
    // off the same packets it feeds the engine, and chat reads it
    roomUsersHandler();
    chatHandler();
});

afterEach(() => {
    playerBlocks.reset();
    user.setIgnoredUsers([]);
    roomScope.reset();
});

describe('chat handler', () => {
    it('shows the remaining mute period from the server in a private generic bubble', () => {
        roomUnits.setOwnObjectId(42);
        const frame = new BinaryWriter().writeInt(3662).getBuffer();
        deliver(
            RemainingMutePeriodMessage,
            new EvaWireDataWrapper(
                IncomingHeader.RemainingMutePeriodMessage,
                new BinaryReader(frame),
            ),
        );
        expect(chat.entries).toMatchObject([
            {
                objectId: 42,
                kind: 'mute',
                styleId: 1,
                text: expect.stringContaining('1 hours, 1 minutes and 2 seconds'),
            },
        ]);
    });
    it('shows the localized respect line using the generic bubble for the recipient', () => {
        i18n.merge({ 'widgets.chatbubble.respect': 'Respect for %username%!' });
        deliver(
            UsersMessage,
            usersFrame({
                webId: 7,
                name: 'Frank',
                figure: 'hd-180-1',
                objectId: 42,
                gender: 'm',
            }),
        );

        const frame = new BinaryWriter().writeInt(7).writeInt(1).getBuffer();
        deliver(
            RespectNotificationMessage,
            new EvaWireDataWrapper(
                IncomingHeader.RespectNotificationMessage,
                new BinaryReader(frame),
            ),
        );

        expect(chat.entries).toMatchObject([
            { objectId: 42, kind: 'respect', text: 'Respect for Frank!', styleId: 1 },
        ]);
        expect(chatStyleFor(1)).toMatchObject({ anonymous: true, hasFace: false });
    });

    it.each([ChatMessage, ShoutMessage, WhisperMessage])(
        'filters ignored account ids before adding chat or animating and resumes after unignore (%s)',
        packet => {
            deliver(
                UsersMessage,
                usersFrame({
                    webId: 7,
                    name: 'Frank',
                    figure: 'hd-180-1',
                    objectId: 42,
                    gender: 'm',
                }),
            );
            engineCalls.length = 0;
            const frame = () =>
                chatFrame({
                    objectId: 42,
                    text: 'hello',
                    gesture: 3,
                    styleId: 0,
                    trackingId: 0,
                });

            user.setIgnoredUsers([7]);
            deliver(packet, frame());
            expect(chat.entries).toHaveLength(0);
            expect(engineCalls).toHaveLength(0);

            // A room object id is not an account id; ignoring it must not hide Frank.
            user.setIgnoredUsers([42]);
            playerBlocks.receiveList([7]);
            const history = chat.historyEntries;
            deliver(packet, frame());
            expect(chat.entries).toHaveLength(0);
            expect(chat.historyEntries).toBe(history);
            expect(engineCalls).toHaveLength(0);
            playerBlocks.receiveUpdate({ result: 0, userId: 7 });
            deliver(packet, frame());
            expect(chat.entries).toHaveLength(1);
            expect(engineCalls.some(call => call.kind === 'updateUserAction')).toBe(
                true,
            );
        },
    );

    it('keeps guest-room chat settings keyed by room across entry resets', () => {
        const active = {
            mode: 0,
            bubbleSize: 2,
            scrollUpFrequency: 2,
            fullHearRange: 50,
            floodSensitivity: 1,
        };
        const preview = { ...active, mode: 1 };
        for (const handler of bus.handlers.get(GetGuestRoomResultMessage) ?? []) {
            handler({ roomInfo: { roomId: 101 }, chat: active });
            handler({ roomInfo: { roomId: 202 }, chat: preview });
        }
        roomScope.reset();
        expect(chat.roomSettings[101]).toEqual(active);
        expect(chat.roomSettings[202]).toEqual(preview);
        chat.resetPreferences();
        expect(chat.roomSettings).toEqual({});
    });

    it.each([true, false])(
        'records active-room metadata with enterRoom:%s without recording other previews',
        enterRoom => {
            chat.resetPreferences();
            room.id = 101;
            for (const handler of bus.handlers.get(GetGuestRoomResultMessage) ?? []) {
                handler({
                    enterRoom: false,
                    roomInfo: { roomId: 202, name: 'Preview' },
                    chat: {},
                });
                handler({
                    enterRoom,
                    roomInfo: { roomId: 101, name: 'Lounge' },
                    chat: {},
                });
            }
            expect(chat.historyEntries).toHaveLength(1);
            expect(chat.historyEntries[0]).toMatchObject({
                type: 'room',
                roomId: 101,
                name: 'Lounge',
            });
            chat.resetPreferences();
        },
    );

    it('turns an incoming chat packet into an entry and animates the speaker', () => {
        deliver(
            UsersMessage,
            usersFrame({
                webId: 7,
                name: 'Frank',
                figure: 'hd-180-1',
                objectId: 42,
                gender: 'm',
            }),
        );
        deliver(
            ChatMessage,
            chatFrame({
                objectId: 42,
                text: 'hello there',
                gesture: 3,
                styleId: 4,
                trackingId: 9,
            }),
        );

        expect(chat.entries).toHaveLength(1);
        expect(chat.entries[0]).toMatchObject({
            objectId: 42,
            name: 'Frank',
            figure: 'hd-180-1',
            gender: 'M',
            userType: RoomObjectUserType.User,
            text: 'hello there',
            styleId: 4,
            kind: 'talk',
            // copied off the handle, never referenced: the avatar keeps walking
            location: { x: 3, y: 4, z: 0.5 },
        });

        expect(engineCalls).toContainEqual({
            kind: 'updateUserAction',
            args: [42, RoomObjectVariableEnum.FigureTalk, 2],
        });
        expect(engineCalls).toContainEqual({
            kind: 'updateUserGesture',
            args: [42, 3],
        });
        // looked up by (category, objectId), never held across the call
        expect(engineCalls).toContainEqual({
            kind: 'objects.get',
            args: [RoomObjectCategoryEnum.Unit, 42],
        });
    });

    it('keeps the name a departed speaker had when the line was said', () => {
        deliver(
            UsersMessage,
            usersFrame({
                webId: 7,
                name: 'Frank',
                figure: 'hd-180-1',
                objectId: 42,
                gender: 'm',
            }),
        );
        deliver(
            ChatMessage,
            chatFrame({
                objectId: 42,
                text: 'bye',
                gesture: 0,
                styleId: 0,
                trackingId: 0,
            }),
        );
        deliver(UserRemoveMessage, removeFrame(42));
        deliver(
            ChatMessage,
            chatFrame({
                objectId: 42,
                text: 'ghost',
                gesture: 0,
                styleId: 0,
                trackingId: 0,
            }),
        );

        expect(chat.entries.map(entry => entry.name)).toEqual(['Frank', '']);
    });

    it('goes quiet once its subscriptions are released', () => {
        expect(bus.releases.size).toBeGreaterThan(0);

        releaseAll();

        expect(bus.releases.size).toBe(0);

        deliver(
            ChatMessage,
            chatFrame({
                objectId: 42,
                text: 'after teardown',
                gesture: 0,
                styleId: 0,
                trackingId: 0,
            }),
        );

        expect(chat.entries).toHaveLength(0);
    });

    it('leaves no transcript or speaker behind when the room resets', () => {
        deliver(
            UsersMessage,
            usersFrame({
                webId: 7,
                name: 'Frank',
                figure: 'hd-180-1',
                objectId: 42,
                gender: 'm',
            }),
        );
        deliver(
            ChatMessage,
            chatFrame({
                objectId: 42,
                text: 'hi',
                gesture: 0,
                styleId: 0,
                trackingId: 0,
            }),
        );

        expect(chat.entries).toHaveLength(1);
        expect(roomUnits.unit(42)).toBeDefined();

        roomScope.reset();

        expect(chat.entries).toHaveLength(0);
        expect(roomUnits.unit(42)).toBeUndefined();
    });
});
