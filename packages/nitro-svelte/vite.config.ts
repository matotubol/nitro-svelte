import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';

const r = (p: string) => `${import.meta.dirname}/${p}`;

const tailwindAutoReference = (): Plugin => {
    const indexCss = path.resolve(r('./src/index.css'));

    return {
        name: 'tailwind-auto-reference',
        enforce: 'pre',
        transform(code, id) {
            const file = path.resolve(id.split('?')[0]);

            // `src/`, not `src/views/`: that path is inherited from nitro-react and does
            // not exist here, so the plugin silently never fired and any co-located
            // feature CSS using @apply would fail with no diagnostic.
            if (
                file === indexCss ||
                !file.endsWith('.css') ||
                !file.startsWith(path.resolve(r('./src'))) ||
                /@reference\b/.test(code) ||
                /@import\s+['"]tailwindcss['"]/.test(code)
            )
                return;

            const rel = path.relative(path.dirname(file), indexCss).replace(/\\/g, '/');

            return `@reference '${rel.startsWith('.') ? rel : './' + rel}';\n${code}`;
        },
    };
};

export default defineConfig({
    build: {
        target: 'baseline-widely-available',
        sourcemap: false,
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
            output: {
                manualChunks: id => {
                    if (id.includes('/packages/nitro-api/')) {
                        return 'nitro-api';
                    }
                    if (id.includes('/packages/nitro-packets/')) {
                        return 'nitro-packets';
                    }
                    if (id.includes('/packages/nitro-renderer/')) {
                        return 'nitro-renderer';
                    }
                    if (id.includes('node_modules')) {
                        return 'vendor';
                    }
                },
            },
        },
    },
    plugins: [
        tailwindAutoReference(),
        svelte(),
        tailwindcss(),
        {
            name: 'playtest-todos',
            apply: 'serve',
            transformIndexHtml(_html, { filename }) {
                if (path.resolve(filename) !== path.resolve(r('./index.html'))) return;

                return [
                    {
                        tag: 'script',
                        attrs: {
                            type: 'module',
                            src: '/scripts/reviews/playtest-todos.js',
                        },
                        injectTo: 'body',
                    },
                ];
            },
        },
    ],
    resolve: {
        dedupe: ['pixi.js', 'svelte'],
        // The sibling packages carry stale compiled `.js` next to their `.ts` sources
        // in `src/`. Vite's default order resolves an extensionless `./Foo` to `Foo.js`
        // before `Foo.ts`, so those artifacts silently shadow every edit to the real
        // source. Put TypeScript first; `.js` still resolves where there is no `.ts`.
        extensions: ['.mts', '.ts', '.mjs', '.js', '.json'],
        alias: [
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
    server: {
        port: 3001,
        strictPort: false,
        fs: {
            allow: [r('.'), r('..'), r('../..')],
        },
    },
});
