import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
    // rune modules (*.svelte.ts) are compiled, not plain TS: the policy talks to
    // state singletons, so the compiler has to be in the pipeline. Effects need
    // client compilation AND the client runtime; the SSR flushSync is a no-op.
    plugins: [svelte({ dynamicCompileOptions: () => ({ generate: 'client' }) })],
    resolve: {
        // same guard as vite.config.ts: stale compiled `.js` siblings in the
        // workspace packages' src/ must not shadow the `.ts` sources under
        // vitest's default extension order
        extensions: ['.mts', '.ts', '.mjs', '.js', '.json'],
        // svelte ships an SSR build and a client build; runes outside a component
        // need the client one, which node conditions would not pick
        conditions: ['browser'],
        alias: [
            {
                find: /^svelte$/,
                replacement: r('node_modules/svelte/src/index-client.js'),
            },
            { find: /^#base\/(.*)/, replacement: r('src/$1') },
            { find: '@nitrodevco/nitro-api', replacement: r('../nitro-api/src') },
            {
                find: '@nitrodevco/nitro-renderer',
                replacement: r('../nitro-renderer/src'),
            },
            {
                find: '@nitrodevco/nitro-packets',
                replacement: r('../nitro-packets/src'),
            },
        ],
    },
    test: {
        environment: 'node',
        include: ['src/**/__tests__/**/*.test.ts'],
    },
});
