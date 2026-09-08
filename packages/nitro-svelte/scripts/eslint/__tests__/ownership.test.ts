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
            filename: filename('app/session/registerSession.svelte.ts'),
            code: "import { registerCatalogSessionHandlers } from '#base/features/catalog/handlers/register.svelte';",
        },
        {
            filename: filename('features/catalog/handlers/register.svelte.ts'),
            code: "import { catalogBrowseHandler } from './catalogBrowse.handler.svelte';",
        },

        {
            filename: filename('ui/room/productPreviewLayout.generated.ts'),
            code: '// Generated from productViewWidget.xml\nexport const layout = {};',
        },
        {
            filename: filename('features/user/handlers/user.handler.svelte.ts'),
            code: "import user from '../user.state.svelte';",
        },
        {
            filename: filename('features/catalog/handlers/catalog.handler.svelte.ts'),
            code: "import state from '../catalog.state.svelte';",
        },
        {
            filename: filename('features/room/tools.ts'),
            code: "import { roomSettings } from '#base/features/navigator/api';",
        },

        {
            filename: filename('ui/controls/Button.svelte'),
            code: "import skin from '#base/theme/skins/controls';",
        },
        {
            filename: filename('ui/windows/FloatingPanel.svelte'),
            code: "import windows from '#base/runtime/windows/windows.state.svelte';",
        },
        {
            filename: filename('ui/room/RoomObjectAnchor.svelte'),
            code: "import room from '../../features/room/api';",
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
                "import { room } from '#base/features/room/room.state.svelte';",
                'app/RoomStageHost.svelte',
            ],
            [
                "import { user } from '#base/features/user/api';",
                'runtime/boot/loaders.ts',
            ],
            [
                "import { user } from '#base/core/user/user.state.svelte';",
                'features/catalog/catalogModel.ts',
            ],
            [
                "import { room } from '#base/features/room/api';",
                'ui/controls/Button.svelte',
            ],
            [
                "import { catalogBrowseHandler } from '#base/features/catalog/handlers/catalogBrowse.handler.svelte';",
                'app/session/registerSession.svelte.ts',
            ],
            [
                "import { room } from '#base/features/room/room.state.svelte';",
                'ui/room/RoomObjectAnchor.svelte',
            ],
            [
                "export { default } from './NavigatorView.svelte';",
                'features/navigator/api.ts',
            ],
            [
                "export { default } from '#base/features/catalog';",
                'features/navigator/api.ts',
            ],
            [
                "import x from '#base/features/catalog/catalog.state.svelte';",
                'features/inventory/model.ts',
            ],
            [
                "export { x } from '../../features/catalog/catalog.state.svelte';",
                'features/user/model.ts',
            ],
            [
                "const x = import('../../app/MainView.svelte');",
                'features/user/model.ts',
            ],
            ["import x from '../runtime/session/scopes';", 'lib/model.ts'],
            [
                "import x from '#base/features/navigator/navigatorSkin';",
                'ui/controls/Button.svelte',
            ],
            [
                "import x from '../../features/navigator/navigatorSkin';",
                'ui/controls/Button.svelte',
            ],
            [
                "export { x } from '../../runtime/windows.state.svelte';",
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
                "const x = require('../../runtime/windows.state.svelte');",
                'ui/controls/Button.svelte',
            ],
            [
                "import x from '../../ui/controls/Button.svelte';",
                'runtime/config/config.state.svelte.ts',
            ],
        ].map(([code, name]) => ({
            code,
            filename: filename(name),
            errors: [{ messageId: 'dependency' }],
        })),
        ...[
            'core/room/handlers/room.handler.svelte.ts',
            'runtime/user/user.state.svelte.ts',
            'runtime/net/handlers/message.handler.svelte.ts',
            'features/room/chat/handlers/chat.handler.svelte.ts',
            'features/room/chat/handlers/helper.ts',
            'features/room/handlers/nested/handlers/helper.ts',
            'runtime/net/handlers/register.svelte.ts',
            'runtime/config.state.svelte.ts',
            'runtime/diagnostics/Overlay.svelte',
            'features/registry.ts',
            'features/catalog/catalog.handler.svelte.ts',
            'features/user/user.handler.svelte.ts',
            'app/handlers/user.handler.svelte.ts',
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
            code: "type Value = import('../../runtime/windows.state.svelte').WindowName;",
            errors: [{ messageId: 'dependency' }],
        },
        {
            filename: filename('ui/controls/Button.svelte'),
            languageOptions: {
                parser: svelteParser,
                parserOptions: { parser: tsParser },
            },
            code: '<script lang="ts">import { room } from "../../features/room/room.state.svelte";</script>',
            errors: [{ messageId: 'dependency' }],
        },
    ],
});
