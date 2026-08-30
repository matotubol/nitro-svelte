/*
 * Monotonic count of GPU submits: every renderer.render call in the lint-named
 * owner files (eslint `rendererRender` rule — the choke points are exhaustive by
 * lint) plus TextureReadback's copy submit notes here. Not a cache — a single
 * ever-growing integer with no entries to bound (leak rule 4 is satisfied by
 * shape); the stats overlay computes rates from successive reads. No deps, so
 * every owner file can import it without cycles.
 */
let submits = 0;

export const SubmitTally = {
    note(): void {
        submits++;
    },
    count(): number {
        return submits;
    },
};
