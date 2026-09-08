import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    AUTH_FAILED_CLOSE_CODES,
    CLOSE_REASONS,
    describeClose,
    isTerminalClose,
    MAX_RECONNECT_ATTEMPTS,
    MAX_TOKEN_RETRIES,
    reconnectDelay,
    TICKET_SPENT_CODES,
    TOKEN_RETRYABLE_CLOSE_CODES,
} from '../closePolicy';

/*
 * The close table as a pure function of (code, token in hand, retries spent),
 * and the backoff's bounds. socketClosePolicy.test.ts drives the same rules
 * through the client; this pins them where they live.
 */

describe('isTerminalClose', () => {
    it.each([1000, 1001, 1006, 3999, 5000])(
        'never on a code outside the private range (%i)',
        code => {
            expect(isTerminalClose(code, false, 0)).toBe(false);
            expect(isTerminalClose(code, true, 0)).toBe(false);
        },
    );

    it.each([4001, 4002, 4003, 4004, 4006, 4042, 4999])(
        'always on private-range code %i, token or not',
        code => {
            expect(isTerminalClose(code, false, 0)).toBe(true);
            expect(isTerminalClose(code, true, 0)).toBe(true);
        },
    );

    it('lets 4005 retry only while a token is held and the retry budget lasts', () => {
        expect(isTerminalClose(4005, false, 0)).toBe(true);

        for (let retries = 0; retries < MAX_TOKEN_RETRIES; retries++)
            expect(isTerminalClose(4005, true, retries)).toBe(false);

        expect(isTerminalClose(4005, true, MAX_TOKEN_RETRIES)).toBe(true);
    });
});

describe('the code tables', () => {
    it('agree with each other', () => {
        for (const code of TICKET_SPENT_CODES)
            expect(AUTH_FAILED_CLOSE_CODES.has(code)).toBe(true);

        for (const code of AUTH_FAILED_CLOSE_CODES)
            expect(TOKEN_RETRYABLE_CLOSE_CODES.has(code)).toBe(false);

        for (const code of [...AUTH_FAILED_CLOSE_CODES, ...TOKEN_RETRYABLE_CLOSE_CODES])
            expect(CLOSE_REASONS.has(code)).toBe(true);
    });
});

describe('describeClose', () => {
    it('prefers the server phrase, then the table, then the bare code', () => {
        expect(describeClose(4001, 'Logged in elsewhere')).toBe('Logged in elsewhere');
        expect(describeClose(4004, '')).toBe('The hotel is full');
        expect(describeClose(4042, '')).toBe('The server ended the session (4042)');
    });

    it('appends the refresh hint on spent-ticket codes, server phrase or not', () => {
        expect(describeClose(4002, '')).toBe(
            'The session was never authenticated — refresh the page to log in again',
        );
        expect(describeClose(4003, 'Ticket already used')).toBe(
            'Ticket already used — refresh the page to log in again',
        );
    });
});

describe('reconnectDelay', () => {
    const attempts = Array.from({ length: MAX_RECONNECT_ATTEMPTS }, (_, i) => i + 1);

    afterEach(() => vi.restoreAllMocks());

    it('doubles from one second and caps at thirty; jitter reaches down to half', () => {
        const random = vi.spyOn(Math, 'random');

        random.mockReturnValue(1);
        expect(attempts.map(reconnectDelay)).toEqual([
            1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000,
        ]);

        random.mockReturnValue(0);
        expect(attempts.map(reconnectDelay)).toEqual([
            500, 1000, 2000, 4000, 8000, 15000, 15000, 15000,
        ]);
    });

    it('stays inside [half, full] of the capped backoff on every attempt', () => {
        for (const attempt of attempts) {
            const full = Math.min(1000 * 2 ** (attempt - 1), 30000);

            for (let sample = 0; sample < 50; sample++) {
                const delay = reconnectDelay(attempt);

                expect(delay).toBeGreaterThanOrEqual(full / 2);
                expect(delay).toBeLessThanOrEqual(full);
            }
        }
    });
});
