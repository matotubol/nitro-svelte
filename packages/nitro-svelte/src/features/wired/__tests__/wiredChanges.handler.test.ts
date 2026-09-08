import {
    WiredProgramChangedMessage,
    WiredProgramListMessage,
    WiredSaveResultMessage,
    WiredVariablesMessage,
} from '@nitrodevco/nitro-packets';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { packetBus } from '#base/features/room/handlers/__tests__/packetBus';

import { wiredChangesHandler } from '../handlers/wiredChanges.handler.svelte';
import { wiredEditorHandler } from '../handlers/wiredEditor.handler.svelte';

vi.mock('#base/runtime/net/listen.svelte', () => ({
    listen: (packet: unknown, handler: (data: object) => void) =>
        packetBus.register(packet, handler),
}));

const calls: { name: string; args: unknown[] }[] = [];

vi.mock('../wired.state.svelte', () => ({
    wired: new Proxy(
        {},
        {
            get:
                (_target, name: string) =>
                (...args: unknown[]) =>
                    calls.push({ name, args }),
        },
    ),
}));

/** A frame's body as the wire reader sees it; the same framing the socket decodes. */
class Wrapper {
    private at = 0;

    constructor(private readonly view: DataView) {}

    readInt(): number {
        const value = this.view.getInt32(this.at);

        this.at += 4;

        return value;
    }

    readBoolean(): boolean {
        return this.view.getUint8(this.at++) !== 0;
    }

    readString(): string {
        const length = this.view.getUint16(this.at);
        const bytes = new Uint8Array(
            this.view.buffer,
            this.view.byteOffset + this.at + 2,
            length,
        );

        this.at += 2 + length;

        return new TextDecoder().decode(bytes);
    }
}

const frame = (...parts: (number | boolean | string)[]) => {
    const bytes: number[] = [];

    for (const part of parts) {
        if (typeof part === 'boolean') bytes.push(part ? 1 : 0);
        else if (typeof part === 'number')
            bytes.push(
                (part >>> 24) & 255,
                (part >>> 16) & 255,
                (part >>> 8) & 255,
                part & 255,
            );
        else {
            const text = new TextEncoder().encode(part);

            bytes.push((text.length >>> 8) & 255, text.length & 255, ...text);
        }
    }

    return new Wrapper(
        new DataView(new Uint8Array(bytes).buffer),
    ) as unknown as Parameters<typeof packetBus.deliver>[1];
};

beforeEach(() => {
    packetBus.reset();
    calls.length = 0;
});

describe('wiredChanges.handler', () => {
    it('hands a save result and a change, author id included, to the state', () => {
        wiredChangesHandler();

        packetBus.deliver(
            WiredSaveResultMessage,
            frame(9, 4, 3, 1, 'go', 1, 'targets: nothing produces $x'),
        );
        packetBus.deliver(WiredProgramChangedMessage, frame(9, 5, 42, 'Somebody'));

        expect(calls).toEqual([
            {
                name: 'setSaveResult',
                args: [
                    9,
                    4,
                    3,
                    [{ nodeKey: 'go', message: 'targets: nothing produces $x' }],
                ],
            },
            { name: 'setProgramChanged', args: [9, 5, 42, 'Somebody'] },
        ]);
    });
});

describe('wiredEditor.handler', () => {
    it('reads the denied flag ahead of the columns', () => {
        wiredEditorHandler();

        packetBus.deliver(WiredProgramListMessage, frame(true, 0, 0, 0, 0, 0, 0, 0));
        packetBus.deliver(
            WiredProgramListMessage,
            frame(false, 1, 7, 1, 'door', 1, true, 1, 3, 1, 0, 1, 2, 1, 0),
        );

        expect(calls[0]).toEqual({ name: 'setPrograms', args: [[], true] });
        expect(calls[1]).toEqual({
            name: 'setPrograms',
            args: [
                [
                    {
                        id: 7,
                        name: 'door',
                        enabled: true,
                        version: 3,
                        origin: 0,
                        nodeCount: 2,
                        state: 0,
                    },
                ],
                false,
            ],
        });
    });

    it("splits the values by whose they are: the room's own beside its definition, a piece's into the roles list", () => {
        wiredEditorHandler();

        packetBus.deliver(
            WiredVariablesMessage,
            frame(
                1,
                'role',
                1,
                'Role',
                1,
                2,
                1,
                3,
                1,
                true,
                1,
                '',
                2,
                'role',
                'role',
                2,
                '"white"',
                '"none"',
                2,
                2,
                0,
                2,
                9,
                0,
            ),
        );

        expect(calls).toEqual([
            {
                name: 'setVariables',
                args: [
                    [
                        {
                            name: 'role',
                            displayName: 'Role',
                            scope: 2,
                            valueType: 3,
                            persistent: true,
                            defaultJson: '',
                            valueJson: '"none"',
                        },
                    ],
                    [{ name: 'role', furniId: 9, valueJson: '"white"' }],
                ],
            },
        ]);
    });
});
