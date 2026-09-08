import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    AuthenticationOKMessage,
    GetIncomingPackets,
    GetOutgoingPackets,
} from '@nitrodevco/nitro-packets';
import { SocketClient } from '../socket.svelte';
import type { Transport, TransportHandlers } from '../transport';

/*
 * The reconnect-token protocol: the server answers every successful auth with
 * a 4051 ReconnectTokenMessage, and the client redeems the newest one (4050)
 * in place of the spent SSO ticket on every later connection. The token lives
 * in sessionStorage (per tab, reload-surviving) with an in-memory mirror for
 * the storage-refused case, dies on any auth-failed close, and unlocks a
 * capped retry on 4005 — the one 4xxx a held token can answer.
 *
 * The server's token store is in-memory: a reconnect across a server RESTART
 * redeems an unknown token and ends 4003-with-refresh. That is expected — one
 * honest failure, covered by the auth-failure cases below.
 */

/* Header ids come out of the packet registry rather than being spelled as
 * literals — same rationale as socket.test.ts: registries are regenerated per
 * emulator, and a literal would break or silently stop testing on a change. */
const headerOf = (registry: Record<string, { name: string }>, name: string): number => {
    const found = Object.entries(registry).find(([, ctor]) => ctor.name === name);

    if (!found)
        throw new Error(`socketReconnectToken.test: no header registered for ${name}`);

    return Number(found[0]);
};

const incoming = GetIncomingPackets() as unknown as Record<string, { name: string }>;
const outgoing = GetOutgoingPackets() as unknown as Record<string, { name: string }>;

const AUTH_HEADER = headerOf(incoming, 'AuthenticationOKMessage');
const TOKEN_HEADER = headerOf(incoming, 'ReconnectTokenMessage');
const CLIENT_HELLO_HEADER = headerOf(outgoing, 'ClientHelloComposer');
const SSO_TICKET_HEADER = headerOf(outgoing, 'SSOTicketComposer');
const RECONNECT_HEADER = headerOf(outgoing, 'ReconnectComposer');

// mirrors socket.svelte.ts (the key is deliberately not exported)
const TOKEN_KEY = 'nitro:reconnectToken';

/** What the server actually issues: 43 chars of base64url. */
const TOKEN_A = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA1';
const TOKEN_B = 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB2';

/** Longer than the capped backoff, so one advance always lets the next attempt through. */
const PAST_BACKOFF_MS = 60_000;

// ---- byte-exact frame building (independent of the client's own writer) ----

const int32 = (value: number): number[] => [
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
];

const int16 = (value: number): number[] => [(value >>> 8) & 0xff, value & 0xff];

const str = (value: string): number[] => {
    const bytes = [...new TextEncoder().encode(value)];

    return [...int16(bytes.length), ...bytes];
};

/** One EvaWire frame: int32 body length, int16 header, raw body bytes. */
const rawFrame = (header: number, body: number[]): ArrayBuffer => {
    const wire = new Uint8Array(6 + body.length);
    const view = new DataView(wire.buffer);

    view.setInt32(0, 2 + body.length);
    view.setInt16(4, header);
    wire.set(body, 6);

    return wire.buffer;
};

/** Server shape: [accountId][suggestedLoginActions length][short×n][identityId]. */
const authOk = (accountId = 1, actions: number[] = [], identityId = 2): ArrayBuffer =>
    rawFrame(AUTH_HEADER, [
        ...int32(accountId),
        ...int32(actions.length),
        ...actions.flatMap(int16),
        ...int32(identityId),
    ]);

const tokenMessage = (token: string, validForSeconds = 1800): ArrayBuffer =>
    rawFrame(TOKEN_HEADER, [...str(token), ...int32(validForSeconds)]);

// ---- harness (socket.test.ts pattern: injected transport, no real timers) ----

type OpenedSocket = {
    handlers: TransportHandlers;
    sent: ArrayBuffer[];
};

const clients: SocketClient[] = [];

const sockets = (ssoTicket?: string) => {
    const opened: OpenedSocket[] = [];

    const client = new SocketClient((_url, handlers) => {
        const sent: ArrayBuffer[] = [];
        const transport: Transport = {
            send: data => sent.push(data),
            close: () => {},
        };

        opened.push({ handlers, sent });

        return transport;
    });

    clients.push(client);

    client.connect({ socketUrl: 'ws://test', production: 'TEST', ssoTicket });

    return { client, opened };
};

const headersSent = (socket: OpenedSocket): number[] =>
    socket.sent.map(data => new DataView(data).getInt16(4));

/** The string field at offset 0 of a sent packet's body. */
const sentBodyString = (data: ArrayBuffer): string => {
    const length = new DataView(data).getInt16(6);

    return new TextDecoder().decode(new Uint8Array(data, 8, length));
};

/** Fakes the per-tab store; the client reads it at construction, so stub first. */
const stubTokenStore = (seed?: string): Map<string, string> => {
    const store = new Map<string, string>();

    if (seed !== undefined) store.set(TOKEN_KEY, seed);

    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
    });

    return store;
};

afterEach(() => {
    for (const client of clients) client.dispose();

    clients.length = 0;

    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('initial login and reconnect credentials', () => {
    it('redeems a stored token on reload without an explicit SSO ticket', () => {
        stubTokenStore(TOKEN_A);

        const { opened } = sockets();

        opened[0].handlers.onOpen();

        expect(headersSent(opened[0])).toEqual([CLIENT_HELLO_HEADER, RECONNECT_HEADER]);
        expect(sentBodyString(opened[0].sent[1])).toBe(TOKEN_A);
    });

    it('uses a new explicit ticket instead of the previous user token', () => {
        const store = stubTokenStore(TOKEN_A);
        const { opened } = sockets('1');

        opened[0].handlers.onOpen();

        expect(headersSent(opened[0])).toEqual([
            CLIENT_HELLO_HEADER,
            SSO_TICKET_HEADER,
        ]);
        expect(sentBodyString(opened[0].sent[1])).toBe('1');
        expect(store.has(TOKEN_KEY)).toBe(false);
    });

    it('does not fall back to the previous user when the new ticket is rejected', () => {
        vi.useFakeTimers();

        const store = stubTokenStore(TOKEN_A);
        const { client, opened } = sockets('invalid-ticket');

        opened[0].handlers.onOpen();
        expect(headersSent(opened[0])).toEqual([
            CLIENT_HELLO_HEADER,
            SSO_TICKET_HEADER,
        ]);
        opened[0].handlers.onClose(4003, '');
        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        expect(client.phase).toBe('closed');
        expect(opened).toHaveLength(1);
        expect(store.has(TOKEN_KEY)).toBe(false);
    });

    it('falls back to the SSO ticket when no token is held', () => {
        stubTokenStore();

        const { opened } = sockets('fresh-ticket');

        opened[0].handlers.onOpen();

        expect(headersSent(opened[0])).toEqual([
            CLIENT_HELLO_HEADER,
            SSO_TICKET_HEADER,
        ]);
        expect(sentBodyString(opened[0].sent[1])).toBe('fresh-ticket');
    });

    it('stores the 4051 token, rotates on the next, and rides the automatic reconnect', () => {
        vi.useFakeTimers();

        const store = stubTokenStore();
        const { client, opened } = sockets('fresh-ticket');

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk());
        client.setReady();
        opened[0].handlers.onMessage(tokenMessage(TOKEN_A));

        expect(store.get(TOKEN_KEY)).toBe(TOKEN_A);

        opened[0].handlers.onMessage(tokenMessage(TOKEN_B));

        expect(store.get(TOKEN_KEY)).toBe(TOKEN_B);

        opened[0].handlers.onClose(1006, 'dropped');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        opened[1].handlers.onOpen();

        // the newest token, never the spent ticket
        expect(headersSent(opened[1])).toEqual([CLIENT_HELLO_HEADER, RECONNECT_HEADER]);
        expect(sentBodyString(opened[1].sent[1])).toBe(TOKEN_B);
    });

    it('strips the spent ?sso= from the URL on authentication', () => {
        stubTokenStore();

        const replaceState =
            vi.fn<(data: unknown, unused: string, url: string | URL) => void>();

        vi.stubGlobal('window', {
            location: { href: 'https://play.example/client?sso=abc123&room=5' },
            history: { state: null, replaceState },
        });

        const { opened } = sockets('abc123');

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk());

        expect(replaceState).toHaveBeenCalledTimes(1);
        expect(String(replaceState.mock.calls[0][2])).toBe(
            'https://play.example/client?room=5',
        );
    });
});

describe('token close policy', () => {
    it.each([4001, 4002, 4003])(
        'auth failure %i clears the token and never retries',
        code => {
            vi.useFakeTimers();

            const store = stubTokenStore(TOKEN_A);
            const { client, opened } = sockets();

            opened[0].handlers.onOpen();
            opened[0].handlers.onClose(code, '');

            expect(client.phase).toBe('closed');
            expect(store.has(TOKEN_KEY)).toBe(false);

            vi.advanceTimersByTime(PAST_BACKOFF_MS);

            expect(opened).toHaveLength(1);
        },
    );

    it('4005 reconnects token-first while a token is held', () => {
        vi.useFakeTimers();

        stubTokenStore(TOKEN_A);

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4005, '');

        expect(client.phase).toBe('reconnecting');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        opened[1].handlers.onOpen();

        expect(headersSent(opened[1])).toEqual([CLIENT_HELLO_HEADER, RECONNECT_HEADER]);
        expect(sentBodyString(opened[1].sent[1])).toBe(TOKEN_A);
    });

    it('4005 with no token in hand stays terminal', () => {
        vi.useFakeTimers();

        stubTokenStore();

        const { client, opened } = sockets('spent-ticket');

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4005, '');

        expect(client.phase).toBe('closed');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        expect(opened).toHaveLength(1);
    });

    it('caps consecutive token retries, then goes terminal', () => {
        vi.useFakeTimers();

        stubTokenStore(TOKEN_A);

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();

        for (let retry = 1; retry <= 2; retry++) {
            opened[retry - 1].handlers.onClose(4005, '');

            expect(client.phase).toBe('reconnecting');

            vi.advanceTimersByTime(PAST_BACKOFF_MS);

            opened[retry].handlers.onOpen();
        }

        opened[2].handlers.onClose(4005, '');

        expect(client.phase).toBe('closed');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        expect(opened).toHaveLength(3);
    });

    it('a successful auth resets the token-retry budget', () => {
        vi.useFakeTimers();

        stubTokenStore(TOKEN_A);

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4005, '');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        opened[1].handlers.onOpen();
        opened[1].handlers.onMessage(authOk());
        client.setReady();
        opened[1].handlers.onMessage(tokenMessage(TOKEN_B));

        opened[1].handlers.onClose(4005, '');

        expect(client.phase).toBe('reconnecting');
    });

    it('marks a 4001 displacement for the overlay', () => {
        stubTokenStore(TOKEN_A);

        const { client, opened } = sockets();

        opened[0].handlers.onOpen();
        opened[0].handlers.onClose(4001, '');

        expect(client.isDisplaced).toBe(true);

        client.retryNow();

        expect(client.isDisplaced).toBe(false);
    });
});

describe('storage hardening', () => {
    it('runs on the in-memory mirror when storage methods throw', () => {
        vi.useFakeTimers();

        const denied = () => {
            throw new Error('denied');
        };

        vi.stubGlobal('sessionStorage', {
            getItem: denied,
            setItem: denied,
            removeItem: denied,
        });

        const { client, opened } = sockets('fresh-ticket');

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk());
        client.setReady();
        opened[0].handlers.onMessage(tokenMessage(TOKEN_A));

        opened[0].handlers.onClose(1006, 'dropped');

        vi.advanceTimersByTime(PAST_BACKOFF_MS);

        opened[1].handlers.onOpen();

        expect(headersSent(opened[1])).toEqual([CLIENT_HELLO_HEADER, RECONNECT_HEADER]);
        expect(sentBodyString(opened[1].sent[1])).toBe(TOKEN_A);

        // clearing must swallow the throw too
        opened[1].handlers.onClose(4003, '');

        expect(client.phase).toBe('closed');
    });

    it('survives a privacy mode where the accessor itself throws', () => {
        Object.defineProperty(globalThis, 'sessionStorage', {
            configurable: true,
            get() {
                throw new Error('denied');
            },
        });

        try {
            const { client, opened } = sockets('fresh-ticket');

            opened[0].handlers.onOpen();
            opened[0].handlers.onMessage(authOk());
            opened[0].handlers.onMessage(tokenMessage(TOKEN_A));

            expect(client.phase).toBe('awaitingHandlers');
        } finally {
            delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
        }
    });
});

describe('AuthenticationOK parse', () => {
    it('skips the suggestedLoginActions block between the two ids', () => {
        stubTokenStore();

        const { client, opened } = sockets();
        const received: object[] = [];

        client.subscribe(AuthenticationOKMessage, data => received.push(data));

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk(7, [11, 22, 33], 42));

        expect(received).toEqual([{ accountId: 7, identityId: 42 }]);
    });

    it('reads an empty action list the same way', () => {
        stubTokenStore();

        const { client, opened } = sockets();
        const received: object[] = [];

        client.subscribe(AuthenticationOKMessage, data => received.push(data));

        opened[0].handlers.onOpen();
        opened[0].handlers.onMessage(authOk(9, [], 13));

        expect(received).toEqual([{ accountId: 9, identityId: 13 }]);
    });
});
