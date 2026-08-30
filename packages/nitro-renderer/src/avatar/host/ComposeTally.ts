/*
 * Monotonic count of avatar full-image composes: AvatarImage.getImage notes here
 * on its compose (cache-miss) path — the direct health metric for the full-image
 * caches, distinct from SubmitTally's raw submit count (a compose is one submit,
 * but most submits are not composes). Not a cache — a single ever-growing
 * integer with no entries to bound (leak rule 4 is satisfied by shape); the
 * stats overlay computes rates. At steady state the compose rate should be the
 * novel-state trickle, not one per animation frame.
 */
let composes = 0;

export const ComposeTally = {
    note(): void {
        composes++;
    },
    count(): number {
        return composes;
    },
};
