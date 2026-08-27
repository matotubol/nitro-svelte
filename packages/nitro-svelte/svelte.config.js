import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
    preprocess: vitePreprocess(),
    compilerOptions: {
        // Force runes mode everywhere — no legacy reactivity ($:, export let) anywhere in this package.
        runes: true,
    },
};
