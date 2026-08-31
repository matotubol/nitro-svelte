/**
 * Dev-build flag for diagnostics that must not run in production: assertions that walk
 * a scene tree, one-shot wiring tripwires, the texture-death probe.
 *
 * Vite injects `import.meta.env`; plain node (vitest, nitro-imager) has no `env` at
 * all, so the default is LOUD — a diagnostic that silently disappears under the test
 * runner is a diagnostic nothing can pin.
 *
 * One definition, because four files had four copies of this expression and the root
 * contract's worst-failure-mode rule is duplicated helpers drifting apart.
 */
export const IS_DEV: boolean =
    (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV ?? true;
