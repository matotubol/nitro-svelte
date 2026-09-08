import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    clientHello,
    handshakeCredential,
    readStoredToken,
    stripSpentTicketFromUrl,
    writeStoredToken,
} from '../handshake';

/*
 * What the client offers after ClientHello, and the two places a credential
 * survives a reload: the per-tab store and the URL. socketReconnectToken.test.ts
 * drives the same through the client; this pins the pure pieces.
 */

// mirrors runtime/session/tabStorage.ts (the key is deliberately not exported)
const TOKEN_KEY = 'nitro:reconnectToken';

afterEach(() => vi.unstubAllGlobals());

describe('handshakeCredential', () => {
    it('redeems a held token ahead of any ticket', () => {
        expect(handshakeCredential('tok', 'ticket')).toEqual({
            kind: 'token',
            params: { token: 'tok' },
        });
    });

    it('replays the ticket only with no token in hand, stamping the elapsed time', () => {
        const credential = handshakeCredential(undefined, 'ticket');

        expect(credential.kind).toBe('ticket');

        if (credential.kind !== 'ticket') return;

        expect(credential.params.ssoTicket).toBe('ticket');
        expect(Number.isInteger(credential.params.elapsedMilliseconds)).toBe(true);
    });

    it('has nothing to offer with neither', () => {
        expect(handshakeCredential(undefined, undefined)).toEqual({ kind: 'none' });
        expect(handshakeCredential(undefined, '')).toEqual({ kind: 'none' });
        expect(handshakeCredential('', '')).toEqual({ kind: 'none' });
    });
});

describe('clientHello', () => {
    it('names the production and the web platform', () => {
        expect(clientHello('PRODUCTION-1')).toEqual({
            production: 'PRODUCTION-1',
            platform: 'WEB',
            clientPlatform: 0,
            deviceCategory: 0,
        });
    });
});

describe('token storage', () => {
    it('round-trips through the per-tab store and removes on undefined', () => {
        const store = new Map<string, string>();

        vi.stubGlobal('sessionStorage', {
            getItem: (key: string) => store.get(key) ?? null,
            setItem: (key: string, value: string) => void store.set(key, value),
            removeItem: (key: string) => void store.delete(key),
        });

        expect(readStoredToken()).toBeUndefined();

        writeStoredToken('abc');

        expect(readStoredToken()).toBe('abc');
        expect([...store.keys()]).toEqual([TOKEN_KEY]);

        writeStoredToken(undefined);

        expect(readStoredToken()).toBeUndefined();
        expect(store.size).toBe(0);
    });
});

describe('stripSpentTicketFromUrl', () => {
    it('removes only the sso parameter and hands the history state back unchanged', () => {
        const replaceState =
            vi.fn<(data: unknown, unused: string, url: string | URL) => void>();
        const state = { restored: true };

        vi.stubGlobal('window', {
            location: { href: 'https://play.example/client?sso=abc123&room=5' },
            history: { state, replaceState },
        });

        stripSpentTicketFromUrl();

        expect(replaceState).toHaveBeenCalledTimes(1);
        expect(replaceState.mock.calls[0][0]).toBe(state);
        expect(String(replaceState.mock.calls[0][2])).toBe(
            'https://play.example/client?room=5',
        );
    });

    it('touches nothing when the URL carries no ticket', () => {
        const replaceState = vi.fn();

        vi.stubGlobal('window', {
            location: { href: 'https://play.example/client?room=5' },
            history: { state: null, replaceState },
        });

        stripSpentTicketFromUrl();

        expect(replaceState).not.toHaveBeenCalled();
    });
});
