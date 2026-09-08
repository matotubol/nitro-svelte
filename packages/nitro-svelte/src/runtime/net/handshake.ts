import type {
    ClientHelloComposerType,
    ReconnectComposerType,
    SSOTicketComposerType,
} from '@nitrodevco/nitro-packets';

import { readTabValue, writeTabValue } from '#base/runtime/session/tabStorage';

/*
 * The reconnect token is stored per tab (tabStorage, sessionStorage) on
 * purpose: the server keeps ONE live token per player and rotates it on every
 * auth, so a shared localStorage slot would let two tabs overwrite — and
 * poison — each other, while per-tab storage still survives a same-tab
 * reload, which is exactly the shape of the server's guarantee. Storage can
 * be refused outright (privacy modes); the in-memory mirror carries this
 * page's life regardless.
 */
export const readStoredToken = (): string | undefined => readTabValue('reconnectToken');

export const writeStoredToken = (token: string | undefined): void =>
    writeTabValue('reconnectToken', token);

/*
 * The URL's ?sso= is spent the moment a login succeeds, but boot re-reads it
 * on every load (boot.svelte.ts) — so a manual F5 would replay the dead ticket
 * ahead of the live sessionStorage token. Strip it once authenticated; history
 * keeps the rest of the URL (?room= forwards included) intact.
 */
export const stripSpentTicketFromUrl = (): void => {
    try {
        const url = new URL(window.location.href);

        if (!url.searchParams.has('sso')) return;

        url.searchParams.delete('sso');
        window.history.replaceState(window.history.state, '', url);
    } catch {
        // no window (tests) or a history refusal: the URL keeps its ticket
    }
};

/** The ClientHello every connection opens with. */
export const clientHello = (production: string): ClientHelloComposerType => ({
    production,
    platform: 'WEB',
    clientPlatform: 0,
    deviceCategory: 0,
});

export type HandshakeCredential =
    | { kind: 'token'; params: ReconnectComposerType }
    | { kind: 'ticket'; params: SSOTicketComposerType }
    | { kind: 'none' };

/** What follows the ClientHello. Token first: the ticket is single-use and long spent by the login that issued the token. */
export const handshakeCredential = (
    token: string | undefined,
    ssoTicket: string | undefined,
): HandshakeCredential => {
    if (token) return { kind: 'token', params: { token } };

    if (ssoTicket && ssoTicket.length)
        return {
            kind: 'ticket',
            params: { ssoTicket, elapsedMilliseconds: Math.round(performance.now()) },
        };

    return { kind: 'none' };
};
