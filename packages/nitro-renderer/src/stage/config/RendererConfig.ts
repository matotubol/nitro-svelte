/*
 * The renderer's own copy of the host configuration.
 *
 * CONTRIBUTION.md (Architecture): "Pass configuration and platform services into
 * their consumers; do not hide dependencies behind global lookups." The host calls
 * setRendererConfig once during boot; nothing in the renderer reads a platform
 * global to find its settings, so headless hosts (nitro-imager, node tests) work
 * without a window shim and simply run on the defaults.
 *
 * Config has exactly one lifetime — the app — so a module-level store is its owner.
 */
let values: Record<string, unknown> = {};

/** Replaces the renderer's view of the host configuration. Boot-time, host-owned. */
export const setRendererConfig = (next: Record<string, unknown>): void => {
    values = { ...next };
};

/** Undefined means "not configured": every caller supplies its own default. */
export const getRendererConfig = <T>(key: string): T | undefined =>
    values[key] as T | undefined;
