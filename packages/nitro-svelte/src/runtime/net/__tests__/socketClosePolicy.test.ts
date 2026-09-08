import { afterEach, describe, expect, it, vi } from 'vitest';

import { SocketClient } from '../socket.svelte';
import type { Transport, TransportHandlers } from '../transport';

/*
 * What a close code means for the reconnect chain. Every private-range code
 * (4000-4999) says "the server chose to end this session": those must go
 * terminal on the first close, known code or not, because a client that
 * retries them replays a spent ticket and manufactures never-authenticated
 * sessions for the server to sweep. Everything else keeps the backoff chain.
 */

type OpenedSocket = {
    handlers: TransportHandlers;
    close: ReturnType<typeof vi.fn>;
};

const clients: SocketClient[] = [];

const sockets = () => {
    const opened: OpenedSocket[] = [];

    const client = new SocketClient((_url, handlers) => {
        const close = vi.fn();
        const transport: Transport = { send: vi.fn(), close };

        opened.push({ handlers, close });

        return transport;
    });

    clients.push(client);

    client.connect({ socketUrl: 'ws://test', production: 'TEST' });

    return { client, opened };
};

describe('socket close policy', () => {
    // dispose stops each client's liveness watchdog along with any reconnect timer
    afterEach(() => {
        for (const client of clients) client.dispose();

        clients.length = 0;

        vi.useRealTimers();
    });

    it.each([
        [4001, 'Logged in from another connection'],
        [
            4002,
            'The session was never authenticated — refresh the page to log in again',
        ],
        [4003, 'The login ticket was refused — refresh the page to log in again'],
        [4004, 'The hotel is full'],
        [4005, 'The connection fell too far behind the server'],
        [4006, 'The server refused the connection (protocol error)'],
        // unknown private-range codes are still the server's word: terminal
        [4042, 'The server ended the session (4042)'],
    ])('goes terminal on server code %i instead of reconnecting', (code, fallback) => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(code, '');

        expect(client.phase).toBe('closed');
        expect(client.closeReason).toBe(fallback);

        vi.advanceTimersByTime(120_000);

        expect(opened).toHaveLength(1);
    });

    it('prefers the reason phrase the server sent over the built-in text', () => {
        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4001, 'Logged in elsewhere');

        expect(client.closeReason).toBe('Logged in elsewhere');
    });

    it('keeps the refresh hint on spent-ticket codes even over a server-sent reason', () => {
        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4003, 'Ticket already used');

        expect(client.closeReason).toBe(
            'Ticket already used — refresh the page to log in again',
        );
    });

    it('still reconnects on an abnormal drop', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(1006, 'dropped');

        expect(client.phase).toBe('reconnecting');

        vi.advanceTimersByTime(2_000);

        expect(opened).toHaveLength(2);
        expect(client.closeReason).toBeUndefined();
    });

    it('jitters each backoff, bounded by the full backoff itself', () => {
        vi.useFakeTimers();

        // random = 1 pins the jitter to its upper bound: exactly the backoff
        const random = vi.spyOn(Math, 'random').mockReturnValue(1);

        try {
            const { opened } = sockets();

            opened[0].handlers.onOpen();
            opened[0].handlers.onClose(1006, 'dropped');

            vi.advanceTimersByTime(999);

            expect(opened).toHaveLength(1);

            vi.advanceTimersByTime(1);

            expect(opened).toHaveLength(2);
        } finally {
            random.mockRestore();
        }
    });

    it('retryNow after a terminal close starts a fresh epoch and clears the reason', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4003, '');

        client.retryNow();

        expect(opened).toHaveLength(2);
        expect(client.phase).toBe('reconnecting');
        expect(client.closeReason).toBeUndefined();
    });

    it('shutdown closes cleanly and its own close event starts no reconnect chain', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        client.shutdown();

        expect(opened[0].close).toHaveBeenCalledWith(1000, 'Page unloading');
        expect(client.phase).toBe('closed');

        // the browser fires the closing socket's onClose after the fact; the
        // epoch moved in shutdown, so it must decline
        opened[0].handlers.onClose(1000, 'Page unloading');

        vi.advanceTimersByTime(120_000);

        expect(opened).toHaveLength(1);
        expect(client.phase).toBe('closed');
    });

    it('a bfcache restore revives a shut-down socket through retryNow', () => {
        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        client.shutdown();
        client.retryNow();

        expect(opened).toHaveLength(2);

        opened[1].handlers.onOpen();

        expect(client.phase).toBe('authenticating');
    });
});
