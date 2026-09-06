import { describe, it } from 'bun:test';
import { RuleTester } from 'eslint';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import svelteParser from 'svelte-eslint-parser';
import ownership from '../ownership.js';

const tsParser = tseslint.parser;

RuleTester.describe = describe;
RuleTester.it = it;
const filename = (name: string) =>
    fileURLToPath(new URL(`../../../src/${name}`, import.meta.url));
const tester = new RuleTester({
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
});
tester.run('ownership', ownership, {
    valid: [
        {
            filename: filename('ui/controls/Button.svelte'),
            code: "import skin from '#base/theme/skins/controls';",
        },
        {
            filename: filename('ui/windows/FloatingPanel.svelte'),
            code: "import windows from '#base/core/windows.state.svelte';",
        },
        {
            filename: filename('ui/room/RoomObjectAnchor.svelte'),
            code: "import room from '../../core/room/room.state.svelte';",
        },
        {
            filename: filename('ui/controls/Select.svelte'),
            code: "import Button from './Button.svelte';",
        },
        {
            filename: filename(
                'features/navigator/layouts/navigatorLayout.generated.ts',
            ),
            code: '// Generated from navigator.xml\nexport const layout = {};',
        },
        {
            filename: filename('app/toolbar/friendBarLayout.generated.ts'),
            code: 'export const layout = {};',
        },
        {
            filename: filename('theme/skins/controls.ts'),
            code: 'export const skins = {};',
        },
        {
            filename: filename('ui/Theme.svelte'),
            code: "import selection from '#base/theme/selection';",
        },
    ],
    invalid: [
        ...[
            [
                "import x from '#base/features/navigator/navigatorSkin';",
                'ui/controls/Button.svelte',
            ],
            [
                "import x from '../../features/navigator/navigatorSkin';",
                'ui/controls/Button.svelte',
            ],
            [
                "export { x } from '../../core/windows.state.svelte';",
                'ui/controls/Button.svelte',
            ],
            [
                "export * from '../windows/FloatingPanel.svelte';",
                'ui/controls/Button.svelte',
            ],
            [
                "const x = import('../../app/MainView.svelte');",
                'theme/skins/controls.ts',
            ],
            [
                'const x = import(`../../app/MainView.svelte`);',
                'theme/skins/controls.ts',
            ],
            ['const x = import(name);', 'theme/skins/controls.ts'],
            ["import x from '../ui/Theme.svelte';", 'theme/selection.ts'],
            ["import x from '@nitrodevco/nitro-renderer';", 'theme/skins/controls.ts'],
            [
                "import x from '../../../scripts/XML/button.xml?raw';",
                'ui/controls/Button.svelte',
            ],
            [
                "import x from '#base/../scripts/layouts/importLayouts';",
                'ui/layout/layout.ts',
            ],
            [
                "const x = require('../../core/windows.state.svelte');",
                'ui/controls/Button.svelte',
            ],
            [
                "import x from '../ui/controls/Button.svelte';",
                'core/config.state.svelte.ts',
            ],
        ].map(([code, name]) => ({
            code,
            filename: filename(name),
            errors: [{ messageId: 'dependency' }],
        })),
        ...[
            'ui/Button.svelte',
            'ui/misc/Stuff.ts',
            'theme/Button.svelte',
            'theme/skins/colors.svelte.ts',
            'theme/misc/colors.ts',
            'ui/layout/roomLayout.generated.ts',
            'ui/controls/button.state.svelte.ts',
            'ui/controls/index.ts',
        ].map(name => ({
            filename: filename(name),
            code: 'export const value = {};',
            errors: [{ messageId: 'placement' }],
        })),
        {
            filename: filename('ui/layout/roomLayout.ts'),
            code: '// Generated from room.xml\nexport const layout = {};',
            errors: [{ messageId: 'placement' }],
        },
        {
            filename: filename('theme/skins/controls.ts'),
            languageOptions: { parser: tsParser },
            code: "type Value = import('../../core/windows.state.svelte').WindowName;",
            errors: [{ messageId: 'dependency' }],
        },
        {
            filename: filename('ui/controls/Button.svelte'),
            languageOptions: {
                parser: svelteParser,
                parserOptions: { parser: tsParser },
            },
            code: '<script lang="ts">import { room } from "../../core/room/room.state.svelte";</script>',
            errors: [{ messageId: 'dependency' }],
        },
    ],
});
