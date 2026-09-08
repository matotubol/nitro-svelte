/*
 * Every private-range close (4000-4999) is terminal by default: the server
 * chose to end the session (turbo-cloud, Turbo.Primitives/Networking/
 * SessionCloseReason.cs), and the SSO ticket was consumed by its first
 * successful login, so an automatic reconnect can only replay a spent ticket,
 * be refused, and join the population of never-authenticated sessions the
 * server has to sweep. A 4xxx code that SHOULD reconnect goes on the
 * allowlist below; today none do unconditionally. The one conditional
 * exception is 4005 (fell behind): while a reconnect token is held it can be
 * redeemed for a fresh session, so it retries — token-gated and capped, see
 * isTerminalClose(). Standard codes (1006 dropped, 1001 server restart, …)
 * still reconnect.
 */
export const CLOSE_REASONS: ReadonlyMap<number, string> = new Map<number, string>([
    [4001, 'Logged in from another connection'],
    [4002, 'The session was never authenticated'],
    [4003, 'The login ticket was refused'],
    [4004, 'The hotel is full'],
    [4005, 'The connection fell too far behind the server'],
    [4006, 'The server refused the connection (protocol error)'],
]);

/** Private-range codes that may still reconnect automatically — currently none. */
export const RETRYABLE_CLOSE_CODES: ReadonlySet<number> = new Set<number>();

/** Private-range codes that may retry, but only while a reconnect token is in hand. */
export const TOKEN_RETRYABLE_CLOSE_CODES: ReadonlySet<number> = new Set<number>([4005]);

/*
 * Ceiling on consecutive token-gated retries. Each SUCCESS rotates the token
 * and resets this, so a healthy session can ride out any number of 4005s over
 * its life — the cap only stops a server that closes 4005 over and over
 * without ever completing an auth.
 */
export const MAX_TOKEN_RETRIES = 2;

/* The single-use ticket is the casualty here: only a fresh page load (which the
 * hotel page answers with a fresh ticket) can log in again. */
export const TICKET_SPENT_CODES: ReadonlySet<number> = new Set<number>([4002, 4003]);
const REFRESH_HINT = 'refresh the page to log in again';

/*
 * Closes that mean this tab's credential (ticket or token) is dead: displaced
 * by another login (4001, whose rotation killed our token), never
 * authenticated (4002), or refused outright (4003 — redemption is single-use
 * even on failure). The stored token is cleared so a reload does not replay it.
 */
export const AUTH_FAILED_CLOSE_CODES: ReadonlySet<number> = new Set<number>([
    4001, 4002, 4003,
]);

export const MAX_RECONNECT_ATTEMPTS = 8;
const RECONNECT_BASE_DELAY_MS = 1_000;
const RECONNECT_MAX_DELAY_MS = 30_000;

/*
 * A 4xxx close is the server's word and terminal — except a token-gated
 * 4005, where the held token can be redeemed for a fresh session. Capped:
 * rotation resets the count on every successful auth, so the cap only
 * bites a server that never lets an auth complete.
 */
export const isTerminalClose = (
    code: number,
    hasToken: boolean,
    tokenRetries: number,
): boolean => {
    if (code < 4000 || code > 4999) return false;
    if (RETRYABLE_CLOSE_CODES.has(code)) return false;

    return !(
        TOKEN_RETRYABLE_CLOSE_CODES.has(code) &&
        hasToken &&
        tokenRetries < MAX_TOKEN_RETRIES
    );
};

/** The overlay's text for a terminal close: the server's phrase when it sent one, else the table's. */
export const describeClose = (code: number, reason: string): string => {
    const base = reason.length
        ? reason
        : (CLOSE_REASONS.get(code) ?? `The server ended the session (${code})`);

    // a spent ticket has one way out, and Try Again is not it
    return TICKET_SPENT_CODES.has(code) ? `${base} — ${REFRESH_HINT}` : base;
};

/** Backoff for the attempt (1-based): doubling from one second, capped, then jittered. */
export const reconnectDelay = (attempt: number): number => {
    const backoff = Math.min(
        RECONNECT_BASE_DELAY_MS * 2 ** (attempt - 1),
        RECONNECT_MAX_DELAY_MS,
    );

    // half-open jitter (50–100% of the backoff): a server restart drops
    // every client in the same instant, and without this they would all
    // knock again in the same instant too
    return Math.round(backoff * (0.5 + Math.random() * 0.5));
};
