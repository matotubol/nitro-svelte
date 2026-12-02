/*
 * THE owner of browser storage (CONTRIBUTION.md, "A feature's shape"): every persisted
 * key is declared in the schema below with its meaning and scope, so ad-hoc
 * keys cannot accrete at call sites. Only sessionStorage is offered — per-tab
 * and reload-surviving — because nothing persisted so far may cross tabs; a
 * cross-tab need adds a localStorage surface HERE, not elsewhere. Privacy
 * modes throw on the storage accessor itself, so every touch is guarded and
 * callers keep an in-memory copy for the refused case.
 */

/** The whole persistence schema: add keys here, never inline at a call site. */
const TAB_KEYS = {
    /** live reconnect token; per-tab because the server rotates ONE token per player */
    reconnectToken: 'nitro:reconnectToken',
    /** The furniture trade whose terminal outcome this player is checking. */
    tradeSettlement: 'nitro:tradeSettlement',
    /** One unsettled purchase per hotel and account in this tab. */
    catalogPurchase: 'nitro:catalogPurchase',
    /** Confirmed HQ departures awaiting their correlated membership reply, per hotel and account. */
    guildDepartures: 'nitro:guildDepartures',
    /** the wired editor window's size as "width,height" in px, so a resize survives a reload */
    wiredWindowSize: 'nitro:wiredWindowSize',
} as const;

export type TabKey = keyof typeof TAB_KEYS;

/* The DOM lib types sessionStorage as always-present; node tests and privacy
 * modes disagree. */
const host = globalThis as { sessionStorage?: Storage };

const storageKey = (key: TabKey, scope?: string): string =>
    scope === undefined ? TAB_KEYS[key] : TAB_KEYS[key] + ':' + scope;

export const readTabValue = (key: TabKey, scope?: string): string | undefined => {
    try {
        return host.sessionStorage?.getItem(storageKey(key, scope)) ?? undefined;
    } catch {
        return undefined;
    }
};

/** undefined removes the key. */
export const writeTabValue = (
    key: TabKey,
    value: string | undefined,
    scope?: string,
): void => {
    try {
        if (value === undefined)
            host.sessionStorage?.removeItem(storageKey(key, scope));
        else host.sessionStorage?.setItem(storageKey(key, scope), value);
    } catch {
        // storage refused: callers carry the value in memory for this page's life
    }
};
