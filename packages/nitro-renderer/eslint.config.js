import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import importPlugin from 'eslint-plugin-import';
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
            'vite.config.js',
        ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    prettier,
    {
        plugins: {
            import: importPlugin,
            'simple-import-sort': simpleImportSort,
            'unused-imports': unusedImports,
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
            'no-useless-assignment': 'off',
            'import/no-duplicates': 'warn',
            'simple-import-sort/imports': 'warn',
            'simple-import-sort/exports': 'warn',
            'unused-imports/no-unused-imports': 'warn',
            '@typescript-eslint/no-unused-vars': [
                'warn',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
            ],
            '@typescript-eslint/no-unsafe-call': 'off',
            '@typescript-eslint/no-unsafe-member-access': 'off',
            '@typescript-eslint/no-unsafe-argument': 'off',
            '@typescript-eslint/no-unsafe-return': 'off',
            '@typescript-eslint/no-unsafe-assignment': 'off',
        },
    },
    // The lifetime contract (see "Lifetime and ownership" in CONTRIBUTION.md). Each rule bans a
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
        rules: {
            'no-restricted-syntax': [
                'error',
                ...lifetimeRules('tickerAdd', 'renderTextureCreate'),
            ],
        },
    },
    {
        files: ['src/stage/gpu/TextureArena.ts', 'src/stage/gpu/AtlasArena.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...lifetimeRules('renderTextureCreate', 'retireLostTexture'),
            ],
        },
    },
    {
        files: ['src/utils/TextureUtils.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...lifetimeRules(
                    'renderTextureCreate',
                    'createImageBitmap',
                    'textureDestroyTrue',
                    'sourceDestroy',
                    'rendererRender',
                ),
            ],
        },
    },
    {
        files: ['src/utils/TextureReadback.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...lifetimeRules('pixiGetPixels', 'rendererRender'),
            ],
        },
    },
    {
        files: ['src/stage/gpu/BatchGroupCacheControl.ts'],
        rules: {
            'no-restricted-syntax': ['error', ...lifetimeRules('batchBindGroupImport')],
        },
    },
    // the submit owners: every renderer.render sits beside a SubmitTally.note(),
    // making the submits counter exhaustive by lint
    {
        files: [
            'src/stage/NitroStage.ts',
            'src/stage/adapters/StageAvatarRasterHost.ts',
            'src/avatar/host/DirectAvatarRasterHost.ts',
            'src/stage/services/SnapshotService.ts',
            'src/stage/services/PreviewerService.ts',
            'src/stage/scene/PlaneRasterizer.ts',
        ],
        rules: {
            'no-restricted-syntax': ['error', ...lifetimeRules('rendererRender')],
        },
    },
];

// Selectors keyed so owner files can subtract exactly the pattern they own.
function lifetimeRules(...exempt) {
    const rules = {
        tickerAdd: {
            selector:
                "CallExpression[callee.property.name='add'][callee.object.callee.name='GetTicker']",
            message:
                'Ticker.shared callbacks live for the page. Frame work runs through FrameDriver hooks; anything else needs its own owner file exempted in eslint.config.js with a guaranteed remove path.',
        },
        tickerSharedAdd: {
            selector:
                "CallExpression[callee.property.name='add'][callee.object.property.name='shared'][callee.object.object.name='Ticker']",
            message:
                'Ticker.shared callbacks live for the page. Register through GetTicker() in an exempted owner file, or use FrameDriver hooks.',
        },
        renderTextureCreate: {
            selector:
                "CallExpression[callee.object.name='RenderTexture'][callee.property.name='create']",
            message:
                'RenderTextures are never auto-freed. Lease from GpuService/TextureArena (refcounted, reclaimed), or mint through TextureUtils.createRenderTexture and TextureUtils.destroyTexture on your dispose path.',
        },
        textureDestroyTrue: {
            selector:
                "CallExpression[callee.property.name='destroy'][arguments.0.value=true]",
            message:
                "destroy(true) outside TextureUtils skips the sanctioned death ordering: the dying source's cached batch BindGroups must be genuinely destroyed first (BatchGroupCacheControl.evictBySource) and the death recorded in the TextureDeathAudit ring — that is what makes a sanctioned death warn-free and any remaining '[BindGroup] ... destroyed while still bound' warn a true destroy-while-displayed positive. Route through TextureUtils.destroyTexture.",
        },
        sourceDestroy: {
            selector:
                "CallExpression[callee.property.name='destroy']:matches([callee.object.property.name='source'], [callee.object.name='source'])",
            message:
                'Destroying a TextureSource directly skips bind-group eviction and the death audit. Route through TextureUtils.destroySource, which evicts the cached batch groups first (BatchGroupCacheControl.evictBySource) and records the death.',
        },
        retireLostTexture: {
            selector: "CallExpression[callee.property.name='retireLostTexture']",
            message:
                "TextureUtils.retireLostTexture shrinks a texture's SOURCE to 1x1 and destroy(false)s the view onto it. On an atlas page that source is shared by ~315 live avatar frames, so it is catastrophic anywhere but the one case it exists for: a lease backend invalidating a generation whose device is gone (AtlasArena/TextureArena.invalidateAll), where the holders cannot be reached and would otherwise resurrect the full texture on the next device. A live texture dies through its lease; a loose one through TextureUtils.destroyTexture.",
        },
        sourceOffChange: {
            selector:
                "CallExpression[callee.property.name='off'][arguments.0.value='change']",
            message:
                "Stripping 'change' listeners severs pixi's ONLY self-repair channel: cached BindGroups re-key off 'change' and fail loud on a destroyed member. Group-side BindGroup.destroy() — a retiring group detaching its OWN listeners — is sanctioned pixi teardown and a different thing entirely; source-side .off('change') strips EVERY subscribed group's repair listener and is never allowed, no owner file. Sanctioned texture death evicts the cached groups instead (TextureUtils -> BatchGroupCacheControl.evictBySource).",
        },
        textureFromCached: {
            selector:
                "CallExpression[callee.object.name='Texture'][callee.property.name='from'][arguments.length<2]",
            message:
                "Texture.from without skipCache writes into pixi's global Cache keyed by the resource — a fresh canvas/image per call grows it forever. Pass `true` as the second argument and own the destroy.",
        },
        createImageBitmap: {
            selector: "CallExpression[callee.name='createImageBitmap']",
            message:
                'Decoded ImageBitmaps pin their pixels until close(). Decode through TextureUtils.createImageTexture so collection unload can close them.',
        },
        gifSprite: {
            selector: "NewExpression[callee.name='GifSprite']",
            message:
                'GifSprite defaults autoPlay/autoUpdate to true and parks itself on Ticker.shared forever, pinning every decoded frame canvas of its GifSource. Gifs are static images here: decode with GifSource.from, keep the one frame texture needed, and destroy the rest through TextureUtils.destroyTexture.',
        },
        // renderer.extract.X(...) chained calls, aliasing the extract system, and
        // GetRenderer().extract — the raster hosts' own extract() method stays legal
        pixiExtract: {
            selector:
                ":matches(CallExpression[callee.object.property.name='extract'], VariableDeclarator[init.property.name='extract'], MemberExpression[property.name='extract'][object.callee.name='GetRenderer'])",
            message:
                "pixi's extract surface (extract.image/base64/canvas/pixels) configures a NEW WebGPU canvas context per call and abandons it to the JS GC, which cannot see its swap-chain + descriptor cost — sustained extraction exhausts the D3D12 descriptor heap and kills the device (the 200-user chat crash). Read pixels through TextureReadback.",
        },
        pixiGetPixels: {
            selector: "CallExpression[callee.property.name='getPixels']",
            message:
                'renderer.texture.getPixels churns a WebGPU canvas per call on the GPU backend. TextureReadback owns the backend split (buffer readback on WebGPU, this call on WebGL).',
        },
        batchBindGroupImport: {
            selector: "ImportSpecifier[imported.name='getTextureBatchBindGroup']",
            message:
                "The patched batcher cache's control surface (getTextureBatchBindGroup.cache — see patches/pixi.js@8.20.1.patch) is reached only through stage/gpu/BatchGroupCacheControl.ts, so eviction/flush/clear discipline stays in one auditable place. Call BatchGroupCacheControl instead.",
        },
        // renderer.render(...) via a local `renderer`, a `.renderer`/`._renderer`
        // property chain, or a GetRenderer()/RequireRenderer()/getRenderer() call
        // chain. Deliberately NOT bare `.render(` — host.render, scene renders and
        // svelte renders are different surfaces and must not trip this.
        rendererRender: {
            selector:
                "CallExpression[callee.property.name='render']:matches([callee.object.name='renderer'], [callee.object.property.name=/^_?renderer$/], [callee.object.callee.name=/^(GetRenderer|RequireRenderer)$/], [callee.object.callee.property.name='getRenderer'])",
            message:
                'Renderer submits live only in the lint-named owner files (NitroStage, StageAvatarRasterHost, DirectAvatarRasterHost, TextureUtils.writeToTexture, SnapshotService, PreviewerService, PlaneRasterizer, TextureReadback), each noting SubmitTally beside the call — that exhaustiveness is what makes the GpuStats submits counter sound. Route the render through an owner, or widen the exemption AND add the tally in the same change.',
        },
        pixiGenerateCanvas: {
            selector: "CallExpression[callee.property.name='generateCanvas']",
            message:
                'texture.generateCanvas creates and configures a new WebGPU canvas per call, abandoned to the GC. Read pixels through TextureReadback and encode with its pooled canvas.',
        },
    };

    return Object.entries(rules)
        .filter(([key]) => !exempt.includes(key))
        .map(([, rule]) => rule);
}

export default config;
