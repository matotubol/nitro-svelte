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
    // repo-wide texture-death rule (mirrors nitro-renderer eslint.config.js): the
    // 'change' listener chain is pixi's only bind-group self-repair channel
    {
        files: ['src/**/*.ts'],
        rules: {
            'no-restricted-syntax': ['error', {
                selector: "CallExpression[callee.property.name='off'][arguments.0.value='change']",
                message: "Stripping 'change' listeners severs pixi's ONLY self-repair channel: cached BindGroups re-key off 'change' and fail loud on a destroyed member. Group-side BindGroup.destroy() — a retiring group detaching its OWN listeners — is sanctioned pixi teardown and a different thing entirely; source-side .off('change') strips EVERY subscribed group's repair listener and is never allowed, no owner file. Sanctioned texture death evicts the cached groups instead (TextureUtils -> BatchGroupCacheControl.evictBySource).",
            }],
        },
    }
];

export default config;