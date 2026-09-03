import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    WiredSaveResult,
} from '@nitrodevco/nitro-api';
import {
    IncomingHeader,
    WiredProgramChangedMessage,
    WiredProgramListMessage,
    WiredProgramMessage,
    WiredSaveResultMessage,
    WiredStatusMessage,
    WiredVariablesMessage,
} from '@nitrodevco/nitro-packets';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { roomScope } from '#base/lib/Scope';

import { wired } from '../wired.state.svelte';
import { wiredChangesHandler } from '../wiredChanges.handler.svelte';
import { wiredEditorHandler } from '../wiredEditor.handler.svelte';
import { packetBus } from '#base/core/room/handlers/__tests__/packetBus';

vi.mock('#base/core/net/listen.svelte', async () => {
    const { packetBus: bus } =
        await import('#base/core/room/handlers/__tests__/packetBus');

    return {
        listen: (packet: unknown, handler: (data: object) => void) =>
            bus.register(packet, handler),
    };
});

vi.mock('#base/core/net/socket.svelte', () => ({ socket: { send: () => undefined } }));

/*
 * The wire, byte for byte, as turbo-cloud's generated serializers write it: a flat packet
 * is its record's primitives in declaration order, and a collection is a count then that
 * many elements.
 */
const frame = (header: number, write: (writer: BinaryWriter) => void) => {
    const writer = new BinaryWriter();

    write(writer);

    return new EvaWireDataWrapper(header, new BinaryReader(writer.getBuffer()));
};

const ints = (writer: BinaryWriter, values: number[]) => {
    writer.writeInt(values.length);

    for (const value of values) writer.writeInt(value);
};

const strings = (writer: BinaryWriter, values: string[]) => {
    writer.writeInt(values.length);

    for (const value of values) writer.writeString(value, true);
};

const bools = (writer: BinaryWriter, values: boolean[]) => {
    writer.writeInt(values.length);

    for (const value of values) writer.writeByte(value ? 1 : 0);
};

const programListFrame = (): IMessageDataWrapper =>
    frame(IncomingHeader.WiredProgramListMessage, writer => {
        ints(writer, [7, 8]);
        strings(writer, ['marathon door', 'gravity']);
        bools(writer, [true, false]);
        ints(writer, [3, 1]);
        ints(writer, [2, 2]);
        ints(writer, [5, 2]);
        ints(writer, [0, 3]);
    });

const programFrame = (documentJson: string): IMessageDataWrapper =>
    frame(IncomingHeader.WiredProgramMessage, writer => {
        writer.writeInt(7);
        writer.writeInt(3);
        writer.writeString(documentJson, true);
        strings(writer, ['go']);
        strings(writer, ['no node produces $exits']);
    });

const variablesFrame = (): IMessageDataWrapper =>
    frame(IncomingHeader.WiredVariablesMessage, writer => {
        strings(writer, ['marathon_level', 'lap']);
        strings(writer, ['Level', 'Lap']);
        ints(writer, [2, 0]);
        ints(writer, [0, 0]);
        bools(writer, [true, false]);
        strings(writer, ['0', '0']);
        strings(writer, ['lap']);
        strings(writer, ['4']);
    });

const statusFrame = (): IMessageDataWrapper =>
    frame(IncomingHeader.WiredStatusMessage, writer => {
        writer.writeInt(2);
        writer.writeInt(1);
        writer.writeLong(900);
        writer.writeLong(3);
        writer.writeLong(0);
        writer.writeLong(1);
        strings(writer, ['marathon door']);
        ints(writer, [2]);
        bools(writer, [true]);
        ints(writer, [12]);
        ints(writer, [4]);
        ints(writer, [2]);
        strings(writer, ['Serial']);
    });

const MARATHON = JSON.stringify({
    name: 'marathon door',
    nodes: [
        { key: 'enter', type: 'trigger.player_enter_room' },
        { key: 'go', type: 'effect.relocate' },
    ],
    edges: [{ from: 'enter', to: 'go' }],
});

beforeEach(() => {
    packetBus.reset();
    roomScope.reset();

    wiredEditorHandler();
    wiredChangesHandler();
});

describe('wired editor handler', () => {
    it('zips the program list columns back into rows', () => {
        packetBus.deliver(WiredProgramListMessage, programListFrame());

        expect(wired.hasListed).toBe(true);
        expect(wired.programs).toEqual([
            {
                id: 7,
                name: 'marathon door',
                enabled: true,
                version: 3,
                origin: 2,
                nodeCount: 5,
                state: 0,
            },
            {
                id: 8,
                name: 'gravity',
                enabled: false,
                version: 1,
                origin: 2,
                nodeCount: 2,
                state: 3,
            },
        ]);
    });

    it('opens a program with its refusals paired up', () => {
        packetBus.deliver(WiredProgramMessage, programFrame(MARATHON));

        expect(wired.open?.id).toBe(7);
        expect(wired.open?.version).toBe(3);
        expect(wired.open?.model?.steps.map(step => step.key)).toEqual(['go']);
        expect(wired.refusals).toEqual([
            { nodeKey: 'go', message: 'no node produces $exits' },
        ]);
    });

    it('pairs each variable with its live room value, when it has one', () => {
        packetBus.deliver(WiredVariablesMessage, variablesFrame());

        expect(wired.variables).toHaveLength(2);
        expect(wired.variables[0]).toMatchObject({
            name: 'marathon_level',
            displayName: 'Level',
            scope: 2,
            persistent: true,
            valueJson: undefined,
        });
        expect(wired.variables[1].valueJson).toBe('4');
    });

    it('reads the runtime counters, longs included', () => {
        packetBus.deliver(WiredStatusMessage, statusFrame());

        expect(wired.status).toMatchObject({
            queuedEvents: 2,
            liveJobs: 1,
            firingsRun: 900,
            firingsRefused: 3,
            breakersOpened: 1,
        });
        expect(wired.status?.programs[0]).toMatchObject({
            name: 'marathon door',
            breakerOpen: true,
            openForTicks: 12,
            schedule: 'Serial',
        });
    });

    it('hears a save answer and somebody else saving through the background bridge', () => {
        packetBus.deliver(WiredProgramMessage, programFrame(MARATHON));

        packetBus.deliver(
            WiredSaveResultMessage,
            frame(IncomingHeader.WiredSaveResultMessage, writer => {
                writer.writeInt(7);
                writer.writeInt(4);
                writer.writeInt(WiredSaveResult.Saved);
                strings(writer, []);
                strings(writer, []);
            }),
        );

        expect(wired.saveState).toBe('saved');
        expect(wired.open?.version).toBe(4);

        packetBus.deliver(
            WiredProgramChangedMessage,
            frame(IncomingHeader.WiredProgramChangedMessage, writer => {
                writer.writeInt(7);
                writer.writeInt(5);
                writer.writeString('someone', true);
            }),
        );

        expect(wired.changedBy).toBe('someone');
    });

    it('goes quiet once its subscriptions are released', () => {
        expect(packetBus.openSubscriptions).toBeGreaterThan(0);

        packetBus.releaseAll();

        expect(packetBus.openSubscriptions).toBe(0);

        packetBus.deliver(WiredProgramListMessage, programListFrame());

        expect(wired.hasListed).toBe(false);
    });
});
