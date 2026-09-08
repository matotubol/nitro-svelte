import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    LatencyPingResponseMessage,
    SSOTicketComposer,
} from '@nitrodevco/nitro-packets';
import { SocketClient } from '../socket.svelte';
import type { Transport, TransportHandlers } from '../transport';

/*
 * The receive path's framing, driven through the injected transport seam. The
 * numbers here are the ones the length-prefix guard turns on: a body that has
 * not all arrived must be kept, and a body that could never arrive must not.
 */

const PING_HEADER = 1084;
const SSO_TICKET_HEADER = 749;
const MAX_PACKET_BYTES = 1_048_576;
const MAX_PENDING_SERVER_MESSAGES = 4096;

/** One frame on the wire: int32 body length, int16 header, body. */
const frame = (
    header: number,
    bodyBytes: number,
    requestId = 0,
): Uint8Array<ArrayBuffer> => {
    const length = 2 + bodyBytes;
    const wire = new Uint8Array(4 + length);
    const view = new DataView(wire.buffer);

    view.setInt32(0, length);
    view.setInt16(4, header);
    view.setInt32(6, requestId);

    return wire;
};

/** Four bytes claiming a body of `length`, and nothing behind them. */
const lengthPrefixOf = (length: number): Uint8Array<ArrayBuffer> => {
    const wire = new Uint8Array(4);

    new DataView(wire.buffer).setInt32(0, length);

    return wire;
};

const concat = (...parts: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> => {
    const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
    const out = new Uint8Array(total);

    let offset = 0;

    for (const part of parts) {
        out.set(part, offset);
        offset += part.byteLength;
    }

    return out;
};

const connected = () => {
    let handlers!: TransportHandlers;

    const close = vi.fn();
    const transport: Transport = { send: vi.fn(), close };
    const opened: Transport[] = [];

    const client = new SocketClient((_url, given) => {
        handlers = given;
        opened.push(transport);

        return transport;
    });

    client.connect({ socketUrl: 'ws://test', production: 'TEST' });
    handlers.onOpen();

    const received: number[] = [];

    client.subscribe(LatencyPingResponseMessage, data => received.push(data.requestId));

    const buffered = () =>
        (client as unknown as { wsBuffer: ArrayBuffer }).wsBuffer.byteLength;

    return {
        client,
        handlers,
        current: () => handlers,
        close,
        received,
        buffered,
        opened,
    };
};

describe('socket framing', () => {
    it('assembles one packet split across three frames', () => {
        const { handlers, received, buffered } = connected();
        const whole = frame(PING_HEADER, MAX_PACKET_BYTES - 8, 7);

        expect(whole.byteLength).toBe(4 + MAX_PACKET_BYTES - 6);

        handlers.onMessage(whole.slice(0, 600_000).buffer);
        expect(received).toHaveLength(0);
        expect(buffered()).toBe(600_000);

        handlers.onMessage(whole.slice(600_000, 1_000_000).buffer);
        expect(received).toHaveLength(0);
        expect(buffered()).toBe(1_000_000);

        handlers.onMessage(whole.slice(1_000_000).buffer);
        expect(received).toEqual([7]);
        expect(buffered()).toBe(0);
    });

    it('accepts a body of exactly the ceiling and rejects one byte more', () => {
        const atCeiling = connected();

        atCeiling.handlers.onMessage(
            frame(PING_HEADER, MAX_PACKET_BYTES - 2, 1).buffer,
        );
        expect(atCeiling.received).toEqual([1]);
        expect(atCeiling.close).not.toHaveBeenCalled();

        const overCeiling = connected();

        overCeiling.handlers.onMessage(lengthPrefixOf(MAX_PACKET_BYTES + 1).buffer);
        expect(overCeiling.close).toHaveBeenCalled();
        expect(overCeiling.buffered()).toBe(0);
    });

    it('drains the buffer on a bogus length instead of waiting for it', () => {
        const { handlers, close, buffered } = connected();

        handlers.onMessage(lengthPrefixOf(2 ** 30).buffer);

        expect(close).toHaveBeenCalled();
        expect(buffered()).toBe(0);

        // the backlog is gone, so the next frame is not recopied behind it
        handlers.onMessage(new Uint8Array(16).buffer);
        expect(buffered()).toBeLessThanOrEqual(16);
    });

    it.each([0, 1, -1])(
        'treats a length of %i as a desync, not a short packet',
        length => {
            const { handlers, close, buffered } = connected();

            handlers.onMessage(
                concat(frame(PING_HEADER, 4, 3), lengthPrefixOf(length)).buffer,
            );

            expect(close).toHaveBeenCalled();
            expect(buffered()).toBe(0);
        },
    );

    it('delivers the packets framed before a bogus length', () => {
        const { handlers, close, received, buffered } = connected();

        handlers.onMessage(
            concat(
                frame(PING_HEADER, 4, 11),
                frame(PING_HEADER, 4, 22),
                lengthPrefixOf(2 ** 30),
            ).buffer,
        );

        expect(received).toEqual([11, 22]);
        expect(close).toHaveBeenCalled();
        expect(buffered()).toBe(0);
    });

    it('keeps a partially arrived body buffered', () => {
        const { handlers, received, close, buffered } = connected();
        const whole = frame(PING_HEADER, 4, 5);

        handlers.onMessage(whole.slice(0, whole.byteLength - 1).buffer);

        expect(received).toHaveLength(0);
        expect(close).not.toHaveBeenCalled();
        expect(buffered()).toBe(whole.byteLength - 1);

        handlers.onMessage(whole.slice(whole.byteLength - 1).buffer);

        expect(received).toEqual([5]);
        expect(buffered()).toBe(0);
    });
});

describe('outbound framing', () => {
    it('writes one length-prefixed buffer per composer', () => {
        const { client, opened } = connected();
        const send = vi.mocked(opened[0].send);

        send.mockClear(); // drop the ClientHello the harness's onOpen composed

        client.send(
            new SSOTicketComposer({ ssoTicket: 'tick', elapsedMilliseconds: 42 }),
        );

        expect(send).toHaveBeenCalledTimes(1);

        const wire = send.mock.calls[0][0] as ArrayBuffer;
        const view = new DataView(wire);

        // int32 length prefix counts everything behind it: header + body
        expect(view.getInt32(0)).toBe(wire.byteLength - 4);
        expect(view.getInt16(4)).toBe(SSO_TICKET_HEADER);
        expect(view.getInt16(6)).toBe(4);
        expect(new TextDecoder().decode(wire.slice(8, 12))).toBe('tick');
        expect(view.getInt32(12)).toBe(42);
    });
});

describe('handshake staging', () => {
    it('caps the awaitingHandlers buffer instead of growing without bound', () => {
        const { client, handlers, received } = connected();

        client.phase = 'awaitingHandlers';

        const flood = concat(
            ...Array.from({ length: MAX_PENDING_SERVER_MESSAGES }, (_, index) =>
                frame(PING_HEADER, 4, index),
            ),
        );

        handlers.onMessage(flood.buffer);

        const pending = () =>
            (client as unknown as { pendingServerMessages: unknown[] })
                .pendingServerMessages.length;

        expect(pending()).toBe(MAX_PENDING_SERVER_MESSAGES);

        // past the cap the stall is loud-and-dropped, not silently accumulated
        handlers.onMessage(frame(PING_HEADER, 4, 1).buffer);

        expect(pending()).toBe(MAX_PENDING_SERVER_MESSAGES);
        expect(received).toHaveLength(0);
    });
});

describe('manual retry', () => {
    afterEach(() => vi.useRealTimers());

    it('does nothing while a reconnect is already in flight', () => {
        vi.useFakeTimers();

        const { client, handlers, opened } = connected();

        handlers.onClose(1006, 'dropped');

        expect(client.phase).toBe('reconnecting');
        expect(opened).toHaveLength(1);

        // the backoff chain is already carrying this attempt; retryNow is the
        // escape hatch for after it gives up, not a way to race it
        client.retryNow();

        expect(opened).toHaveLength(1);

        vi.advanceTimersByTime(2_000);

        expect(opened).toHaveLength(2);
    });

    it('reopens once reconnection has given up', () => {
        vi.useFakeTimers();

        const { client, current, opened } = connected();

        // each attempt owns the socket it opened, so the give-up count only
        // advances when the socket that is live at the time closes
        for (let attempt = 0; attempt < 9; attempt++) {
            current().onClose(1006, 'dropped');
            vi.advanceTimersByTime(60_000);
        }

        expect(client.phase).toBe('closed');

        const before = opened.length;

        client.retryNow();

        expect(opened).toHaveLength(before + 1);
    });
});
