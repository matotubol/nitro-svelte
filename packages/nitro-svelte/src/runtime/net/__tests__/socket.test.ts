import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    GetIncomingPackets,
    GetOutgoingPackets,
    LatencyPingRequestComposer,
    LatencyPingResponseMessage,
    IgnoreUserComposer,
    IgnoreResultMessage,
    IgnoredUsersMessage,
} from '@nitrodevco/nitro-packets';
import { connectionScope } from '#base/runtime/session/scopes';
import { SocketClient } from '../socket.svelte';
import type { Transport, TransportHandlers } from '../transport';

/*
 * The connection lifecycle: epochs, the authentication handoff, the two buffered
 * directions, and the backoff chain — all driven through the injected transport
 * seam, with no timer left to real time.
 */

/*
 * Header ids come out of the packet registry rather than being spelled as
 * literals. They are regenerated per emulator and the two we build against
 * disagree, so a literal would either break the suite on a regeneration or —
 * far worse for UNCLAIMED_HEADER — quietly stop testing what it claims to.
 */
const headerOf = (registry: Record<string, { name: string }>, name: string): number => {
    const found = Object.entries(registry).find(([, ctor]) => ctor.name === name);

    if (!found) throw new Error(`socket.test: no header registered for ${name}`);

    return Number(found[0]);
};

const incoming = GetIncomingPackets() as unknown as Record<string, { name: string }>;
const outgoing = GetOutgoingPackets() as unknown as Record<string, { name: string }>;

const AUTH_HEADER = headerOf(incoming, 'AuthenticationOKMessage');
const PING_RESPONSE_HEADER = headerOf(incoming, 'LatencyPingResponseMessage');
const PING_REQUEST_HEADER = headerOf(outgoing, 'LatencyPingRequestComposer');
const CLIENT_HELLO_HEADER = headerOf(outgoing, 'ClientHelloComposer');

/** Discovered, not assumed: no incoming packet may claim this one. */
const UNCLAIMED_HEADER = (() => {
    let header = 9999;

    while (incoming[header] != null) header += 1;

    return header;
})();

// mirrors socket.svelte.ts: the attempt after this one lands on 'closed'
const MAX_RECONNECT_ATTEMPTS = 8;

/** Longer than the capped backoff, so one advance always lets the next attempt through. */
const PAST_BACKOFF_MS = 60_000;

/** One frame on the wire: int32 body length, int16 header, int32 fields. */
const frame = (header: number, ...body: number[]): Uint8Array<ArrayBuffer> => {
    const wire = new Uint8Array(6 + body.length * 4);
    const view = new DataView(wire.buffer);

    view.setInt32(0, 2 + body.length * 4);
    view.setInt16(4, header);

    body.forEach((value, index) => view.setInt32(6 + index * 4, value));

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

// body: [accountId][suggestedLoginActions count = 0][identityId]
const authOk = (): Uint8Array<ArrayBuffer> => frame(AUTH_HEADER, 1, 0, 2);
const pingResponse = (requestId: number): Uint8Array<ArrayBuffer> =>
    frame(PING_RESPONSE_HEADER, requestId);

type OpenedSocket = {
    handlers: TransportHandlers;
    sent: ArrayBuffer[];
};

const clients: SocketClient[] = [];
const scopeReleases: Array<() => void> = [];

/*
 * Everything a test body touches that outlives it: connectionScope is a module
 * singleton shared by the whole file, and each client owns a TimerBag that can
 * still hold a scheduled reconnect. Both are torn down here rather than at the
 * end of a test, because a failing assertion never reaches the end of a test —
 * and a leaked scope callback or a surviving reconnect would then make the
 * tests after it pass or fail for a reason that is not their own.
 */
afterEach(() => {
    for (const client of clients) client.dispose();
    for (const release of scopeReleases) release();

    clients.length = 0;
    scopeReleases.length = 0;

    vi.useRealTimers();
});

/** A connectionScope spy that is unregistered even if the test throws first. */
const onConnectionReset = () => {
    const reset = vi.fn();

    scopeReleases.push(connectionScope.onReset(reset));

    return reset;
};

const sockets = (onSend: (data: ArrayBuffer) => void = () => {}) => {
    const opened: OpenedSocket[] = [];

    const client = new SocketClient((_url, handlers) => {
        const sent: ArrayBuffer[] = [];
        const transport: Transport = {
            send: data => {
                sent.push(data);
                onSend(data);
            },
            close: () => {},
        };

        opened.push({ handlers, sent });

        return transport;
    });

    clients.push(client);

    client.connect({ socketUrl: 'ws://test', production: 'TEST' });

    return { client, opened };
};

const headersSent = (socket: OpenedSocket): number[] =>
    socket.sent.map(data => new DataView(data).getInt16(4));

describe('connection epochs', () => {
    it('advances the epoch once per attempt, retries included', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        expect(client.epoch).toBe(1);
        expect(client.phase).toBe('connecting');

        for (let attempt = 1; attempt <= 3; attempt++) {
            opened[attempt - 1].handlers.onClose(1006, 'dropped');

            vi.advanceTimersByTime(PAST_BACKOFF_MS);

            expect(client.epoch).toBe(attempt + 1);
            expect(opened).toHaveLength(attempt + 1);
            expect(client.phase).toBe('reconnecting');
            expect(client.isReconnecting).toBe(true);
            expect(client.isAuthenticated).toBe(false);
        }
    });

    it('resets the connection scope on the second authentication and not the first', () => {
        vi.useFakeTimers();

        const reset = onConnectionReset();
        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk().buffer);

        expect(client.phase).toBe('awaitingHandlers');
        expect(client.isAuthenticated).toBe(true);
        expect(reset).not.toHaveBeenCalled();

        opened[0].handlers.onClose(1006, 'dropped');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        opened[1].handlers.onOpen();
        opened[1].handlers.onMessage(authOk().buffer);

        expect(client.phase).toBe('awaitingHandlers');
        expect(reset).toHaveBeenCalledTimes(1);
    });
});

describe('buffered traffic', () => {
    it('sends Ignore and dispatches its real registered acknowledgement and list frames', () => {
        const { client, opened } = sockets();
        const result = vi.fn();
        const list = vi.fn();
        scopeReleases.push(client.subscribe(IgnoreResultMessage, result));
        scopeReleases.push(client.subscribe(IgnoredUsersMessage, list));
        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk().buffer);
        client.setReady();
        client.send(new IgnoreUserComposer({ userId: 200 }));
        expect(headersSent(opened[0]).at(-1)).toBe(
            headerOf(outgoing, 'IgnoreUserComposer'),
        );
        expect(new DataView(opened[0].sent.at(-1)!).getInt32(6)).toBe(200);
        opened[0].handlers.onMessage(
            frame(headerOf(incoming, 'IgnoreResultMessage'), 1, 200).buffer,
        );
        opened[0].handlers.onMessage(
            frame(headerOf(incoming, 'IgnoredUsersMessage'), 1, 200).buffer,
        );
        expect(result).toHaveBeenCalledExactlyOnceWith({ result: 1, userId: 200 });
        expect(list).toHaveBeenCalledExactlyOnceWith({ userIds: [200] });
        opened[0].handlers.onMessage(
            frame(headerOf(incoming, 'IgnoreResultMessage'), 3, 200).buffer,
        );
        opened[0].handlers.onMessage(
            frame(headerOf(incoming, 'IgnoredUsersMessage'), 0).buffer,
        );
        expect(result).toHaveBeenLastCalledWith({ result: 3, userId: 200 });
        expect(list).toHaveBeenLastCalledWith({ userIds: [] });
    });
    it('holds outgoing packets until the handlers are ready', () => {
        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk().buffer);

        client.send(new LatencyPingRequestComposer({ requestId: 1 }));

        expect(headersSent(opened[0])).toEqual([CLIENT_HELLO_HEADER]);

        client.setReady();

        expect(client.phase).toBe('ready');
        expect(client.isAuthenticated).toBe(true);
        expect(headersSent(opened[0])).toEqual([
            CLIENT_HELLO_HEADER,
            PING_REQUEST_HEADER,
        ]);

        client.send(new LatencyPingRequestComposer({ requestId: 2 }));

        expect(headersSent(opened[0])).toEqual([
            CLIENT_HELLO_HEADER,
            PING_REQUEST_HEADER,
            PING_REQUEST_HEADER,
        ]);
    });

    it('flushes the server backlog ahead of the client backlog, each in arrival order', () => {
        const log: string[] = [];

        const { client, opened } = sockets(data => {
            const view = new DataView(data);

            if (view.getInt16(4) === PING_REQUEST_HEADER)
                log.push(`out ${view.getInt32(6)}`);
        });

        client.subscribe(LatencyPingResponseMessage, data =>
            log.push(`in ${data.requestId}`),
        );

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk().buffer);

        client.send(new LatencyPingRequestComposer({ requestId: 1 }));
        opened[0].handlers.onMessage(pingResponse(10).buffer);
        client.send(new LatencyPingRequestComposer({ requestId: 2 }));
        opened[0].handlers.onMessage(pingResponse(11).buffer);

        expect(log).toEqual([]);

        client.setReady();

        expect(log).toEqual(['in 10', 'in 11', 'out 1', 'out 2']);
    });
});

describe('reconnect backoff', () => {
    it('lands on closed once the attempts are spent', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        for (let attempt = 1; attempt <= MAX_RECONNECT_ATTEMPTS; attempt++) {
            opened[attempt - 1].handlers.onClose(1006, 'dropped');

            expect(client.phase).toBe('reconnecting');
            expect(client.reconnectAttempt).toBe(attempt);

            vi.advanceTimersByTime(PAST_BACKOFF_MS);
        }

        expect(opened).toHaveLength(MAX_RECONNECT_ATTEMPTS + 1);

        opened[MAX_RECONNECT_ATTEMPTS].handlers.onClose(1006, 'dropped');

        expect(client.phase).toBe('closed');
        expect(client.isDisconnected).toBe(true);
        expect(client.isReconnecting).toBe(false);

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        expect(opened).toHaveLength(MAX_RECONNECT_ATTEMPTS + 1);
    });

    it('takes a manual retry only from closed, and starts the count over', () => {
        vi.useFakeTimers();

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk().buffer);
        client.setReady();

        client.retryNow();

        expect(opened).toHaveLength(1);
        expect(client.phase).toBe('ready');

        for (let attempt = 1; attempt <= MAX_RECONNECT_ATTEMPTS + 1; attempt++) {
            opened[opened.length - 1].handlers.onClose(1006, 'dropped');

            vi.advanceTimersByTime(PAST_BACKOFF_MS);
        }

        expect(client.phase).toBe('closed');
        expect(client.reconnectAttempt).toBe(MAX_RECONNECT_ATTEMPTS);

        client.retryNow();

        expect(opened).toHaveLength(MAX_RECONNECT_ATTEMPTS + 2);
        expect(client.reconnectAttempt).toBe(0);
        expect(client.phase).toBe('reconnecting');
    });
});

describe('liveness watchdog', () => {
    /** connect, authenticate, setReady — the only phase the watchdog guards */
    const readyClient = () => {
        const made = sockets();

        made.opened[0].handlers.onOpen();
        made.opened[0].handlers.onMessage(authOk().buffer);
        made.client.setReady();

        return made;
    };

    const pingsSent = (socket: OpenedSocket): number =>
        headersSent(socket).filter(header => header === PING_REQUEST_HEADER).length;

    it('stays quiet while traffic flows, probes once the silence threshold passes', () => {
        vi.useFakeTimers();

        const { opened } = readyClient();

        // traffic every 10s: silence never reaches the 15s threshold
        for (let i = 0; i < 3; i++) {
            vi.advanceTimersByTime(10_000);
            opened[0].handlers.onMessage(pingResponse(99).buffer);
        }

        expect(pingsSent(opened[0])).toBe(0);

        vi.advanceTimersByTime(15_000);

        expect(pingsSent(opened[0])).toBe(1);
    });

    it('an answered probe keeps the connection alive', () => {
        vi.useFakeTimers();

        const { client, opened } = readyClient();

        vi.advanceTimersByTime(15_000);

        expect(pingsSent(opened[0])).toBe(1);

        opened[0].handlers.onMessage(pingResponse(1).buffer);

        vi.advanceTimersByTime(14_000);

        expect(client.phase).toBe('ready');
        expect(pingsSent(opened[0])).toBe(1);
    });

    it('an unanswered probe declares the half-open socket dead and reconnects', () => {
        vi.useFakeTimers();

        const { client, opened } = readyClient();

        vi.advanceTimersByTime(15_000);

        expect(pingsSent(opened[0])).toBe(1);

        vi.advanceTimersByTime(5_000);

        expect(client.phase).toBe('reconnecting');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        expect(opened).toHaveLength(2);
    });

    it('probeLiveness (tab return) probes at once and detects death on the short deadline', () => {
        vi.useFakeTimers();

        const { client, opened } = readyClient();

        vi.advanceTimersByTime(5_000);
        client.probeLiveness();

        expect(pingsSent(opened[0])).toBe(1);

        vi.advanceTimersByTime(5_000);

        expect(client.phase).toBe('reconnecting');
    });
});

describe('dispatch', () => {
    it('stops delivering to an unsubscribed listener', () => {
        const { client, opened } = sockets();
        const received: number[] = [];

        const release = client.subscribe(LatencyPingResponseMessage, data =>
            received.push(data.requestId),
        );

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(pingResponse(1).buffer);

        release();

        opened[0].handlers.onMessage(pingResponse(2).buffer);

        expect(received).toEqual([1]);
    });

    it('runs every listener that was live when dispatch began', () => {
        const { client, opened } = sockets();
        const seen: string[] = [];

        let releaseThird = (): void => {};

        client.subscribe(LatencyPingResponseMessage, () => {
            seen.push('first');
            releaseThird();
        });
        client.subscribe(LatencyPingResponseMessage, () => seen.push('second'));
        releaseThird = client.subscribe(LatencyPingResponseMessage, () =>
            seen.push('third'),
        );

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(pingResponse(1).buffer);

        expect(seen).toEqual(['first', 'second', 'third']);

        seen.length = 0;

        opened[0].handlers.onMessage(pingResponse(2).buffer);

        expect(seen).toEqual(['first', 'second']);
    });

    it('carries on past an unclaimed header and a listener that throws', () => {
        const { client, opened } = sockets();
        const received: number[] = [];

        client.subscribe(LatencyPingResponseMessage, data => {
            received.push(data.requestId);

            if (data.requestId === 1) throw new Error('handler failed');
        });

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(
            concat(frame(UNCLAIMED_HEADER, 0), pingResponse(1), pingResponse(2)).buffer,
        );

        expect(received).toEqual([1, 2]);
    });
});
