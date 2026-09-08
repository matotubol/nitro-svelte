import { describe, expect, it } from 'vitest';

import type {
    IncomingPacketConstructor,
    OutgoingPacketConstructor,
} from '@nitrodevco/nitro-api';
import {
    AuthenticationOKMessage,
    GetIncomingPackets,
    GetOutgoingPackets,
    LatencyPingRequestComposer,
} from '@nitrodevco/nitro-packets';

import {
    incomingHeaderOf,
    incomingPacketFor,
    outgoingHeaderOf,
} from '../packetRegistry';

/*
 * The registry is the generated tables inverted. No header is spelled as a
 * literal: they are regenerated per emulator (socket.test.ts has the rationale).
 */

const incoming = GetIncomingPackets() as unknown as Record<
    string,
    IncomingPacketConstructor<object>
>;
const outgoing = GetOutgoingPackets() as unknown as Record<
    string,
    OutgoingPacketConstructor<object>
>;

const headerOf = (registry: Record<string, { name: string }>, name: string): number => {
    const found = Object.entries(registry).find(([, ctor]) => ctor.name === name);

    if (!found)
        throw new Error(`packetRegistry.test: no header registered for ${name}`);

    return Number(found[0]);
};

describe('packetRegistry', () => {
    it('resolves an incoming header to its class and the class to its header', () => {
        const header = headerOf(incoming, 'AuthenticationOKMessage');

        expect(incomingPacketFor(header)).toBe(AuthenticationOKMessage);
        expect(incomingHeaderOf(AuthenticationOKMessage)).toBe(header);
    });

    it('resolves an outgoing class to its header', () => {
        expect(outgoingHeaderOf(LatencyPingRequestComposer)).toBe(
            headerOf(outgoing, 'LatencyPingRequestComposer'),
        );
    });

    it('answers undefined for anything unregistered', () => {
        class Stray {
            parse(): object {
                return {};
            }
        }

        let unclaimed = 9999;

        while (incoming[unclaimed] != null) unclaimed += 1;

        expect(incomingPacketFor(unclaimed)).toBeUndefined();
        expect(incomingHeaderOf(Stray)).toBeUndefined();
        expect(
            outgoingHeaderOf(Stray as unknown as OutgoingPacketConstructor<object>),
        ).toBeUndefined();
    });

    it('carries every generated entry', () => {
        for (const [header, ctor] of Object.entries(incoming))
            expect(incomingPacketFor(Number(header))).toBe(ctor);

        for (const ctor of Object.values(outgoing)) {
            const header = outgoingHeaderOf(ctor);

            expect(header).toBeDefined();
            expect(outgoing[String(header)]).toBe(ctor);
        }
    });
});
