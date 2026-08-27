import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        // same guard as the react vite config: stale compiled `.js` siblings in src/
        // must not shadow the `.ts` sources under vitest's default extension order
        extensions: ['.mts', '.ts', '.tsx', '.mjs', '.js', '.jsx', '.json'],
        alias: {
            // mirror of package.json "imports"; stage tests run in plain node, no GPU
            '#renderer/assets': fileURLToPath(new URL('./src/assets/index.ts', import.meta.url)),
            '#renderer/avatar': fileURLToPath(new URL('./src/avatar/index.ts', import.meta.url)),
            '#renderer/room': fileURLToPath(new URL('./src/room/index.ts', import.meta.url)),
            '#renderer/session': fileURLToPath(new URL('./src/session/index.ts', import.meta.url)),
            '#renderer/stage': fileURLToPath(new URL('./src/stage/index.ts', import.meta.url)),
            '#renderer/utils': fileURLToPath(new URL('./src/utils/index.ts', import.meta.url)),
        },
    },
    test: {
        environment: 'node',
        include: ['src/stage/__tests__/**/*.test.ts'],
    },
});
