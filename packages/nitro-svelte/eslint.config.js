import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import svelte from 'eslint-plugin-svelte';
import svelteParser from 'svelte-eslint-parser';
import tseslint from 'typescript-eslint';

import nitro from './eslint-local-rules.js';
import svelteConfig from './svelte.config.js';

/*
 * Rules here enforce CLAUDE.md and PACKAGE-CONTRACT.md. Structural checks
 * eslint cannot express (barrels, cross-package imports) live in scripts/contract.mjs.
 * The exemption overrides at the bottom mirror CLAUDE.md "Who may do what" — extend
 * both together or neither.
 */

// a bare `name:` entry only matches that exact specifier, so a relative import walks past it
const LISTEN_PATTERNS = [
    '#base/core/net/listen.svelte',
    '**/core/net/listen.svelte',
    '**/net/listen.svelte',
    '**/listen.svelte',
];

/** Each key is one architectural rule; a rule with two syntactic forms lists both, so an exemption can never lift one and leave the other. */
const S = {
    composerImport: {
        selector:
            "ImportDeclaration[source.value='@nitrodevco/nitro-packets'] ImportSpecifier[imported.name=/Composer$/]",
        message:
            'Composers belong to *.state.svelte.ts action methods. Views and policies call actions.',
    },
    composerNamespace: {
        selector:
            "ImportDeclaration[source.value='@nitrodevco/nitro-packets'] ImportNamespaceSpecifier",
        message:
            'Namespace-importing nitro-packets bypasses the composer rule. Import the packets you need by name.',
    },
    stageSingleton: [
        {
            selector: 'CallExpression[callee.name=/^Get(NitroStage|Renderer)$/]',
            message:
                'GetNitroStage()/GetRenderer() are confined to boot, RoomState, the policy seam and the stage primitives. Never cache the value across a frame: GpuService.restart() swaps the renderer and the canvas.',
        },
        {
            selector: 'ImportSpecifier[imported.name=/^Get(NitroStage|Renderer)$/]',
            message:
                'GetNitroStage/GetRenderer are confined to boot, RoomState, the policy seam and the stage primitives. Aliasing the import does not lift the rule.',
        },
    ],
    avatarManager: {
        selector: "CallExpression[callee.name='GetAvatarRenderManager']",
        message:
            'Avatar rendering is confined to ui/avatar/avatarImagery.ts, the figure-keyed cache every UI avatar goes through (one compose + GPU readback per unique figure, ever). Render through <AvatarImage>.',
    },
    legacyReactive: {
        selector: "LabeledStatement[label.name='$']",
        message: 'Runes only: use $derived or $effect, not $:.',
    },
    nestedState: {
        selector:
            "CallExpression[callee.name='$state'] > CallExpression[callee.name='$state']",
        message: 'Nested $state.',
    },
    busSubscribe: {
        selector:
            "CallExpression[callee.property.name=/^(on|off|once)$/][callee.object.property.name='events']",
        message:
            'Engine bus subscribe/unsubscribe belongs to onRoomEvent/onStageEvent or RoomPolicy.',
    },
    rawTimer: {
        selector:
            'CallExpression[callee.name=/^(setTimeout|setInterval|clearTimeout|clearInterval)$/]',
        message: 'Use TimerBag (CLAUDE.md rule 4) or an $effect teardown.',
    },
    rawListener: {
        selector: 'CallExpression[callee.property.name=/^(add|remove)EventListener$/]',
        message:
            "Use on() from 'svelte/events' (it returns the matching remover) or a declarative on* attribute.",
    },
    rawRaf: {
        selector:
            'CallExpression[callee.name=/^(requestAnimationFrame|cancelAnimationFrame)$/]',
        message:
            "Per-frame work runs on the engine ticker: onStageEvent('frame', ...).",
    },
    // Observers are NOT here on purpose: nitro/effect-must-release already forces a
    // teardown for them. These four have no $effect-shaped use in this package at all.
    rawConnection: {
        selector:
            'NewExpression[callee.name=/^(WebSocket|Worker|EventSource|BroadcastChannel)$/]',
        message:
            'Connections live behind the transport seam (core/net/transport.ts), so the client can run headless against a fixture.',
    },
    objectUrl: {
        selector:
            "MemberExpression[object.name='URL'][property.name=/^(createObjectURL|revokeObjectURL)$/]",
        message:
            'Object URLs leak unless owned (CLAUDE.md rule 2): an LruCache with onEvict revoking, or an $effect teardown.',
    },
    ctorNameKey: {
        selector:
            "MemberExpression[property.name='name'][object.type='MemberExpression'][object.property.name='constructor']",
        message:
            'constructor.name is rewritten by the minifier. Key registries by constructor identity, not by name.',
    },
    socketSubscribe: {
        selector:
            "CallExpression[callee.object.name='socket'][callee.property.name='subscribe']",
        message:
            'listen() is the only subscribe surface: it ties the subscription to component lifetime and an enabled gate. Bare socket.subscribe() has no owner.',
    },
    rawFetch: {
        selector: "CallExpression[callee.name='fetch']",
        message:
            'HTTP lives in core/boot/loaders.ts, behind a timed, abortable load function.',
    },
    storage: [
        {
            selector: 'MemberExpression[object.name=/^(localStorage|sessionStorage)$/]',
            message:
                'Client persistence has no owner module yet. When it becomes real it gets ONE owner with a schema and a scope, not ad-hoc keys.',
        },
        {
            selector:
                'MemberExpression[object.property.name=/^(localStorage|sessionStorage)$/]',
            message:
                'Client persistence has no owner module yet. window.localStorage does not lift the rule.',
        },
    ],
};

const NO_EFFECT = {
    selector: "CallExpression[callee.name='$effect']",
    message:
        'A rune class exposes action methods, not $effects: an $effect here reads the state it also writes and re-runs itself. Work that keys on an epoch or a readiness flag belongs to a *.handler.svelte.ts.',
};

/** Flat config REPLACES no-restricted-syntax wholesale, so every list is built from one source. */
const syntax = (opts = {}) => [
    'error',
    ...Object.entries(S)
        .filter(([k]) => !(opts.allow ?? []).includes(k))
        .flatMap(([, v]) => v),
    ...(opts.noEffect ? [NO_EFFECT] : []),
];

const I = {
    react: {
        group: ['@nitrodevco/nitro-react', '**/nitro-react/**'],
        message: 'nitro-react is a reference implementation, never a dependency.',
    },
    deepEngine: {
        group: [
            '@nitrodevco/*/src',
            '@nitrodevco/*/src/**',
            '@nitrodevco/*/dist',
            '@nitrodevco/*/dist/**',
            '@nitrodevco/nitro-api/*',
            '@nitrodevco/nitro-packets/*',
            '@nitrodevco/nitro-renderer/*',
        ],
        message:
            'Import the package entry point only. A deep path bypasses the public surface and the manualChunks split.',
    },
    pixi: {
        group: ['pixi.js', 'pixi.js/*', '@pixi/*'],
        message:
            'Pixels and geometry live in nitro-renderer (PACKAGE-CONTRACT.md). nitro-svelte holds no pixi values or types.',
    },
    features: {
        group: ['**/features/**', '#base/features/*'],
        message:
            'core/, lib/ and theme/ must not import features/ — it collapses every lazy chunk into the main bundle.',
    },
    crossFeature: {
        group: ['**/features/*/*', '**/features/*/**'],
        message:
            "Cross-feature imports go through the feature's index.ts (CLAUDE.md, Feature modules).",
    },
    app: {
        group: ['#base/app/**', '**/app/**'],
        message: 'app/ is the shell. Nothing below it imports it.',
    },
    theme: {
        group: ['#base/theme/**', '**/theme/**', '#base/ui/**', '**/ui/**'],
        message: 'core/ is headless: it renders nothing and imports no chrome.',
    },
    themeRuntime: {
        group: [
            '#base/core/**',
            '**/core/**',
            '#base/ui/**',
            '**/ui/**',
            '@nitrodevco/nitro-renderer',
            '@nitrodevco/nitro-packets',
        ],
        message:
            'theme/ owns styling data only. Components, layout primitives and game state belong to their own layers.',
    },
    game: {
        group: [
            '@nitrodevco/nitro-packets',
            '@nitrodevco/nitro-renderer',
            '#base/core/**',
            '#base/theme/**',
            '#base/ui/**',
        ],
        message: 'lib/ is game-agnostic infrastructure (CLAUDE.md, Layout).',
    },
    renderer: {
        group: ['@nitrodevco/nitro-renderer'],
        message:
            'core/net must run headless: importing the renderer drags pixi into every socket test. Use performance.now() for timings.',
    },
    listen: {
        group: LISTEN_PATTERNS,
        message: 'listen() is the wire edge: *.handler.svelte.ts files only.',
    },
};

/*
 * $effect is the component lifecycle here: nitro/effect-must-release watches $effect,
 * and onMount/onDestroy would smuggle acquisitions past it. Context would hide a
 * lifetime that scopes make explicit. App.svelte alone keeps onMount for the one-shot
 * boot call.
 */
const LIFECYCLE_NAMES = [
    'onMount',
    'onDestroy',
    'beforeUpdate',
    'afterUpdate',
    'createEventDispatcher',
    'getContext',
    'setContext',
    'hasContext',
    'getAllContexts',
];

const imports = (opts = {}) => [
    'error',
    {
        paths: [
            {
                name: 'svelte/store',
                message: 'Runes only: state lives in *.state.svelte.ts rune classes.',
            },
            {
                name: 'svelte',
                importNames: opts.allowMount
                    ? LIFECYCLE_NAMES.filter(name => name !== 'onMount')
                    : LIFECYCLE_NAMES,
                message:
                    'Use $effect (the leak rule watches it, lifecycle imports bypass it). Shared state is a module singleton with a scope reset, never context.',
            },
        ],
        patterns: [
            I.react,
            I.deepEngine,
            ...(opts.allowPixi ? [] : [I.pixi]),
            ...(opts.allowListen ? [] : [I.listen]),
            ...(opts.groups ?? []),
        ],
    },
];

export default defineConfig([
    globalIgnores([
        '**/node_modules/**',
        '**/dist/**',
        '.svelte-kit/**',
        '*.config.js',
        '*.config.ts',
        'eslint-local-rules.js',
    ]),
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },
    js.configs.recommended,
    tseslint.configs.recommended,
    svelte.configs['flat/recommended'],
    {
        files: ['**/*.ts'],
        languageOptions: {
            parser: tseslint.parser,
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
                extraFileExtensions: ['.svelte'],
            },
            globals: { ...globals.browser },
        },
    },
    {
        files: ['**/*.svelte', '**/*.svelte.ts'],
        languageOptions: {
            parser: svelteParser,
            parserOptions: {
                parser: tseslint.parser,
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
                extraFileExtensions: ['.svelte'],
                svelteConfig,
            },
            globals: { ...globals.browser },
        },
    },
    {
        files: ['**/*.ts', '**/*.svelte'],
        plugins: { nitro },
        rules: {
            '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
            '@typescript-eslint/no-misused-promises': 'error',
            '@typescript-eslint/await-thenable': 'error',
            '@typescript-eslint/require-await': 'error',
            '@typescript-eslint/return-await': ['error', 'always'],
            '@typescript-eslint/no-unnecessary-type-assertion': 'error',
            '@typescript-eslint/no-unsafe-argument': 'error',
            '@typescript-eslint/no-unnecessary-condition': 'error',
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
            ],

            'svelte/no-add-event-listener': 'error',
            'svelte/no-dom-manipulating': 'error',
            'svelte/valid-compile': ['error', { ignoreWarnings: false }],
            'svelte/prefer-derived-over-derived-by': 'error',
            'svelte/no-top-level-browser-globals': 'error',
            'svelte/block-lang': ['error', { script: ['ts'] }],
            'svelte/button-has-type': 'error',
            'svelte/require-event-prefix': 'error',
            'svelte/no-ignored-unsubscribe': 'error',
            'svelte/no-inspect': 'error',
            'svelte/require-each-key': 'error',
            'svelte/valid-each-key': 'error',
            'svelte/require-event-dispatcher-types': 'error',
            'svelte/prefer-svelte-reactivity': 'error',
            'svelte/no-unused-svelte-ignore': 'error',
            'svelte/no-svelte-internal': 'error',

            'nitro/effect-must-release': 'error',
            'nitro/svelte-ts-owns-runes': 'error',
            'nitro/ownership': 'error',
            'nitro/require-release-pair': [
                'error',
                [
                    {
                        acquire:
                            '^(Container|Sprite|Graphics|Text|BitmapText|RenderTexture|Texture|TilingSprite|NineSliceSprite|AnimatedSprite|Mesh|ParticleContainer|Filter)$',
                        release: '^destroy$',
                        kind: 'new',
                        message:
                            'CLAUDE.md rule 5: whoever creates a pixi object destroys it, intermediate containers included.',
                    },
                    {
                        acquire: '^createObjectURL$',
                        release: '^revokeObjectURL$',
                        kind: 'call',
                        message:
                            'createObjectURL with no matching revokeObjectURL leaks the blob for the life of the document.',
                    },
                ],
            ],

            'no-restricted-syntax': syntax(),
            'no-restricted-imports': imports(),
            'no-warning-comments': [
                'error',
                { terms: ['todo', 'fixme', 'hack', 'xxx'], location: 'anywhere' },
            ],
            'no-console': ['error', { allow: ['table'] }],
            eqeqeq: ['error', 'always', { null: 'ignore' }],
            'no-var': 'error',
            'prefer-const': 'error',
        },
    },

    // `let x = $props()` / `let x = $state()` must stay `let`; svelte/prefer-const knows that, core prefer-const does not
    {
        files: ['**/*.svelte', '**/*.svelte.ts'],
        rules: { 'prefer-const': 'off', 'svelte/prefer-const': 'error' },
    },

    {
        files: ['src/lib/**'],
        rules: {
            'no-restricted-imports': imports({ groups: [I.features, I.app, I.game] }),
        },
    },
    // Skin metadata and shared controls stay independent of feature modules and app/.
    {
        files: ['src/ui/**'],
        rules: { 'no-restricted-imports': imports({ groups: [I.features, I.app] }) },
    },
    {
        files: ['src/theme/**'],
        rules: {
            'no-restricted-imports': imports({
                groups: [I.features, I.app, I.themeRuntime],
            }),
        },
    },
    {
        files: ['src/core/**'],
        rules: {
            'no-restricted-imports': imports({ groups: [I.features, I.app, I.theme] }),
        },
    },
    {
        files: ['src/core/net/**'],
        rules: {
            'no-restricted-imports': imports({
                groups: [I.features, I.app, I.theme, I.renderer],
            }),
        },
    },
    // the ONE sanctioned pixi import in this package: the dev-only devtools
    // extension wiring — engine chrome, not engine use (CLAUDE.md, Who may do what)
    {
        files: ['src/core/diagnostics/pixiDevtools.ts'],
        rules: {
            'no-restricted-imports': imports({
                allowPixi: true,
                groups: [I.features, I.app, I.theme],
            }),
        },
    },
    {
        files: ['src/features/**'],
        rules: {
            'no-restricted-imports': imports({ groups: [I.crossFeature, I.app] }),
        },
    },

    // the shell reaches features through their index.ts, exactly like a sibling feature would
    {
        files: ['src/app/**'],
        rules: { 'no-restricted-imports': imports({ groups: [I.crossFeature] }) },
    },

    // the one-shot boot call; everything else uses $effect
    {
        files: ['src/App.svelte'],
        rules: { 'no-restricted-imports': imports({ allowMount: true }) },
    },

    // the wire seam itself
    {
        files: ['src/core/net/listen.svelte.ts'],
        rules: { 'no-restricted-syntax': syntax({ allow: ['socketSubscribe'] }) },
    },

    // the wire edge: listen() lands here, and the per-epoch / per-readiness $effects that gate it
    {
        files: ['**/*.handler.svelte.ts', '**/features/background.svelte.ts'],
        rules: {
            'no-restricted-imports': imports({
                allowListen: true,
                groups: [I.crossFeature, I.app],
            }),
        },
    },

    // action methods are the only outbound protocol surface
    {
        files: ['**/*.state.svelte.ts'],
        rules: {
            'no-restricted-syntax': syntax({
                allow: ['composerImport'],
                noEffect: true,
            }),
        },
    },
    {
        files: ['src/core/net/socket.svelte.ts'],
        rules: {
            'no-restricted-syntax': syntax({
                allow: ['composerImport'],
                noEffect: true,
            }),
        },
    },

    {
        files: ['**/*.policy.ts', 'src/core/room/policy/**'],
        rules: { 'no-restricted-syntax': syntax({ allow: ['stageSingleton'] }) },
    },
    {
        files: ['src/core/room/policy/RoomPolicy.ts'],
        rules: {
            'no-restricted-syntax': syntax({
                allow: ['stageSingleton', 'busSubscribe'],
            }),
        },
    },

    // singleton owners: boot, the diagnostics tools, the stage primitives, the stage host
    {
        files: [
            'src/core/boot/**',
            'src/core/diagnostics/**',
            'src/core/stage/**',
            'src/app/RoomStageHost.svelte',
        ],
        rules: {
            'no-restricted-syntax': syntax({
                allow: ['stageSingleton', 'avatarManager', 'busSubscribe'],
            }),
        },
    },

    // the HTTP edge; a boot file, so it keeps the singleton allowances above
    {
        files: ['src/core/boot/loaders.ts'],
        rules: {
            'no-restricted-syntax': syntax({
                allow: ['rawFetch', 'stageSingleton', 'avatarManager', 'busSubscribe'],
            }),
        },
    },

    // room state owns the stage handle AND sends room composers
    {
        files: [
            'src/core/room/room.state.svelte.ts',
            'src/core/room/roomBuild.state.svelte.ts',
        ],
        rules: {
            'no-restricted-syntax': syntax({
                allow: ['composerImport', 'stageSingleton'],
                noEffect: true,
            }),
        },
    },

    {
        files: ['src/ui/avatar/avatarImagery.ts'],
        rules: { 'no-restricted-syntax': syntax({ allow: ['avatarManager'] }) },
    },
    {
        files: ['src/lib/TimerBag.ts'],
        rules: { 'no-restricted-syntax': syntax({ allow: ['rawTimer'] }) },
    },
    {
        files: ['src/core/net/transport.ts'],
        rules: { 'no-restricted-syntax': syntax({ allow: ['rawConnection'] }) },
    },
    {
        files: ['src/lib/tabStorage.ts'],
        rules: { 'no-restricted-syntax': syntax({ allow: ['storage'] }) },
    },

    {
        files: ['**/__tests__/**'],
        rules: {
            'no-restricted-syntax': 'off',
            'no-restricted-imports': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unnecessary-condition': 'off',
            '@typescript-eslint/no-unnecessary-type-assertion': 'off',
            'svelte/no-ignored-unsubscribe': 'off',
            'nitro/effect-must-release': 'off',
            'nitro/require-release-pair': 'off',
        },
    },
]);
