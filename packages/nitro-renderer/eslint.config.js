import js from '@eslint/js';
import stylistic from "@stylistic/eslint-plugin";
import prettier from 'eslint-config-prettier';
import importPlugin from "eslint-plugin-import";
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** @type {import('eslint').Linter.Config[]} */
const config = [
    { 
        ignores: [
            '**/node_modules/**',
            '**/dist/**',
            '**/build/**',
            '**/.turbo/**',
            '**/.vite/**',
            '**/coverage/**',
            '**/*.d.ts',
            'eslint.config.js',
            'prettier.config.js',
            'vite.config.js'
        ]
    },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    prettier,
    {
        plugins: {
            "import": importPlugin,
            'simple-import-sort': simpleImportSort,
            'unused-imports': unusedImports,
            '@stylistic': stylistic
        },
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
            globals: {
                ...globals.browser,
            },
        },
        rules: {
            'no-console': 'off',
            'no-debugger': 'warn',
            'no-else-return': 'warn',
            'no-lonely-if': 'warn',
            "no-useless-assignment": "off",
            "import/no-duplicates": "warn",
            'simple-import-sort/imports': 'warn',
            'simple-import-sort/exports': 'warn',
            'unused-imports/no-unused-imports': 'warn',
            '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
            "@stylistic/function-paren-newline": ["error", "multiline-arguments"],
            "@typescript-eslint/no-unsafe-call": "off",
            "@typescript-eslint/no-unsafe-member-access": "off",
            "@typescript-eslint/no-unsafe-argument": "off",
            "@typescript-eslint/no-unsafe-return": "off",
            "@typescript-eslint/no-unsafe-assignment": "off"
        },
    },
    // The lifetime contract (see packages/nitro-renderer/CLAUDE.md). Each rule bans a
    // pattern that produced a real leak; the owner files exempted below are the ONLY
    // places the pattern has a matching release path.
    {
        files: ['src/**/*.ts'],
        ignores: ['src/**/__tests__/**'],
        rules: {
            'no-restricted-syntax': ['error', ...lifetimeRules()],
        },
    },
    {
        files: ['src/stage/frame/FrameDriver.ts', 'src/utils/DeferredGpuDisposal.ts'],
        rules: { 'no-restricted-syntax': ['error', ...lifetimeRules('tickerAdd')] },
    },
    {
        files: ['src/utils/TexturePool.ts'],
        rules: { 'no-restricted-syntax': ['error', ...lifetimeRules('tickerAdd', 'renderTextureCreate')] },
    },
    {
        files: ['src/stage/gpu/TextureArena.ts'],
        rules: { 'no-restricted-syntax': ['error', ...lifetimeRules('renderTextureCreate')] },
    },
    {
        files: ['src/utils/TextureUtils.ts'],
        rules: { 'no-restricted-syntax': ['error', ...lifetimeRules('renderTextureCreate', 'createImageBitmap', 'textureDestroyTrue', 'sourceDestroy')] },
    },
    {
        files: ['src/utils/TextureReadback.ts'],
        rules: { 'no-restricted-syntax': ['error', ...lifetimeRules('pixiGetPixels')] },
    }
];

// Selectors keyed so owner files can subtract exactly the pattern they own.
function lifetimeRules(...exempt) {
    const rules = {
        tickerAdd: {
            selector: "CallExpression[callee.property.name='add'][callee.object.callee.name='GetTicker']",
            message: 'Ticker.shared callbacks live for the page. Frame work runs through FrameDriver hooks; anything else needs its own owner file exempted in eslint.config.js with a guaranteed remove path.',
        },
        tickerSharedAdd: {
            selector: "CallExpression[callee.property.name='add'][callee.object.property.name='shared'][callee.object.object.name='Ticker']",
            message: 'Ticker.shared callbacks live for the page. Register through GetTicker() in an exempted owner file, or use FrameDriver hooks.',
        },
        renderTextureCreate: {
            selector: "CallExpression[callee.object.name='RenderTexture'][callee.property.name='create']",
            message: 'RenderTextures are never auto-freed. Lease from GpuService/TextureArena (refcounted, reclaimed), or mint through TextureUtils.createRenderTexture and TextureUtils.destroyTexture on your dispose path.',
        },
        textureDestroyTrue: {
            selector: "CallExpression[callee.property.name='destroy'][arguments.0.value=true]",
            message: "destroy(true) on a texture that ever rendered makes every entry of pixi's immortal WebGPU batch bind-group cache warn '[BindGroup] ... destroyed while still bound to a shader'. Destroy through TextureUtils.destroyTexture, which detaches those listeners first.",
        },
        sourceDestroy: {
            selector: "CallExpression[callee.property.name='destroy']:matches([callee.object.property.name='source'], [callee.object.name='source'])",
            message: 'Destroying a TextureSource directly trips the same bind-group warn spam as texture.destroy(true). Route through TextureUtils.destroySource.',
        },
        textureFromCached: {
            selector: "CallExpression[callee.object.name='Texture'][callee.property.name='from'][arguments.length<2]",
            message: "Texture.from without skipCache writes into pixi's global Cache keyed by the resource — a fresh canvas/image per call grows it forever. Pass `true` as the second argument and own the destroy.",
        },
        createImageBitmap: {
            selector: "CallExpression[callee.name='createImageBitmap']",
            message: 'Decoded ImageBitmaps pin their pixels until close(). Decode through TextureUtils.createPngTexture so collection unload can close them.',
        },
        gifSprite: {
            selector: "NewExpression[callee.name='GifSprite']",
            message: 'GifSprite defaults autoPlay/autoUpdate to true and parks itself on Ticker.shared forever, pinning every decoded frame canvas of its GifSource. Gifs are static images here: decode with GifSource.from, keep the one frame texture needed, and destroy the rest through TextureUtils.destroyTexture.',
        },
        // renderer.extract.X(...) chained calls, aliasing the extract system, and
        // GetRenderer().extract — the raster hosts' own extract() method stays legal
        pixiExtract: {
            selector: ":matches(CallExpression[callee.object.property.name='extract'], VariableDeclarator[init.property.name='extract'], MemberExpression[property.name='extract'][object.callee.name='GetRenderer'])",
            message: "pixi's extract surface (extract.image/base64/canvas/pixels) configures a NEW WebGPU canvas context per call and abandons it to the JS GC, which cannot see its swap-chain + descriptor cost — sustained extraction exhausts the D3D12 descriptor heap and kills the device (the 200-user chat crash). Read pixels through TextureReadback.",
        },
        pixiGetPixels: {
            selector: "CallExpression[callee.property.name='getPixels']",
            message: 'renderer.texture.getPixels churns a WebGPU canvas per call on the GPU backend. TextureReadback owns the backend split (buffer readback on WebGPU, this call on WebGL).',
        },
        pixiGenerateCanvas: {
            selector: "CallExpression[callee.property.name='generateCanvas']",
            message: 'texture.generateCanvas creates and configures a new WebGPU canvas per call, abandoned to the GC. Read pixels through TextureReadback and encode with its pooled canvas.',
        },
    };

    return Object.entries(rules)
        .filter(([key]) => !exempt.includes(key))
        .map(([, rule]) => rule);
}

export default config;