import { afterEach, describe, expect, it, vi } from 'vitest';

import { LatencyPingResponseMessage } from '@nitrodevco/nitro-packets';
import { SocketClient } from '../socket.svelte';
import type { Transport, TransportHandlers } from '../transport';

/*
 * Epoch identity across the transport seam: which callbacks a given connection
 * attempt is still allowed to act on. A socket the client has already moved
 * past may still fire — a recorded fixture fires from inside the factory, a
 * real WebSocket fires long after close() returns — and neither may touch the
 * session that replaced it.
 */

const PING_HEADER = 1084;
const CLIENT_HELLO_HEADER = 4000;
const SSO_TICKET_HEADER = 749;

/** One frame on the wire: int32 body length, int16 header, body. */
const frame = (requestId: number): Uint8Array<ArrayBuffer> => {
    const wire = new Uint8Array(10);
    const view = new DataView(wire.buffer);

    view.setInt32(0, 6);
    view.setInt16(4, PING_HEADER);
    view.setInt32(6, requestId);

    return wire;
};

type OpenedSocket = {
    handlers: TransportHandlers;
    send: ReturnType<typeof vi.fn>;
};

const sockets = () => {
    const opened: OpenedSocket[] = [];

    const client = new SocketClient((_url, handlers) => {
        const send = vi.fn();
        const transport: Transport = { send, close: vi.fn() };

        opened.push({ handlers, send });

        return transport;
    });

    const buffered = () =>
        (client as unknown as { wsBuffer: ArrayBuffer }).wsBuffer.byteLength;

    client.connect({ socketUrl: 'ws://test', production: 'TEST' });

    return { client, opened, buffered };
};

describe('socket lifecycle', () => {
    afterEach(() => vi.useRealTimers());

    it('acts on a transport that opens and delivers from inside the factory', () => {
        const received: number[] = [];
        const sent: ArrayBuffer[] = [];

        const client = new SocketClient((_url, handlers) => {
            handlers.onOpen();
            handlers.onMessage(frame(42).buffer);

            return { send: data => sent.push(data), close: vi.fn() };
        });

        client.subscribe(LatencyPingResponseMessage, data =>
            received.push(data.requestId),
        );
        client.connect({
            socketUrl: 'ws://replay',
            production: 'TEST',
            ssoTicket: 'ticket',
        });

        expect(client.phase).toBe('authenticating');
        expect(received).toEqual([42]);

        // the handshake is composed while the factory is still running, before
        // there is a transport to write on: it must still reach the wire
        expect(sent.map(data => new DataView(data).getInt16(4))).toEqual([
            CLIENT_HELLO_HEADER,
            SSO_TICKET_HEADER,
        ]);
    });

    it('ignores a replaced socket that closes after the reconnect took over', () => {
        vi.useFakeTimers();

        const { client, opened, buffered } = sockets();
        const stale = opened[0];

        stale.handlers.onOpen();
        stale.handlers.onClose(1006, 'dropped');

        vi.advanceTimersByTime(2_000);

        expect(opened).toHaveLength(2);

        opened[1].handlers.onOpen();
        opened[1].handlers.onMessage(frame(7).buffer.slice(0, 9));

        expect(buffered()).toBe(9);

        stale.handlers.onClose(1006, 'dropped again');

        expect(client.phase).toBe('authenticating');
        expect(buffered()).toBe(9);
        expect(client.reconnectAttempt).toBe(0);

        vi.advanceTimersByTime(60_000);

        expect(opened).toHaveLength(2);
    });

    it('ignores a replaced socket that delivers after the reconnect took over', () => {
        vi.useFakeTimers();

        const received: number[] = [];
        const { client, opened, buffered } = sockets();
        const stale = opened[0];

        client.subscribe(LatencyPingResponseMessage, data =>
            received.push(data.requestId),
        );

        stale.handlers.onOpen();
        stale.handlers.onClose(1006, 'dropped');

        vi.advanceTimersByTime(2_000);
        opened[1].handlers.onOpen();

        stale.handlers.onMessage(frame(13).buffer);

        expect(received).toEqual([]);
        expect(buffered()).toBe(0);
    });

    it('stays closed when a socket closes after disposal', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        client.dispose();

        opened[0].handlers.onClose(1006, 'dropped');

        expect(client.phase).toBe('closed');

        vi.advanceTimersByTime(60_000);

        expect(opened).toHaveLength(1);
    });

    it('drops packets that arrive after disposal', () => {
        const received: number[] = [];
        const { client, opened, buffered } = sockets();

        client.subscribe(LatencyPingResponseMessage, data =>
            received.push(data.requestId),
        );

        opened[0].handlers.onOpen();
        client.dispose();

        opened[0].handlers.onMessage(frame(5).buffer);

        expect(received).toEqual([]);
        expect(buffered()).toBe(0);
    });
});
