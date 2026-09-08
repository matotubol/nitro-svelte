import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../../src/', import.meta.url));
const relative = filename => path.relative(sourceRoot, filename).replaceAll('\\', '/');
const uiGroups = new Set([
    'controls',
    'surfaces',
    'windows',
    'overlays',
    'avatar',
    'room',
    'layout',
]);
const foundationGroups = new Set(['controls', 'surfaces', 'layout']);

/** Resolve ownership before checking it, so aliases and relative paths obey the same rules. */
export default {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            placement: '{{reason}}',
            dependency: '{{owner}} cannot import {{target}}. {{reason}}',
        },
    },
    create(context) {
        const filename = relative(context.filename);
        const [layer, group] = filename.split('/');
        if (filename.startsWith('../') || filename.includes('/__tests__/')) return {};
        const shared = layer === 'ui' || layer === 'theme';
        const foundation = layer === 'ui' && foundationGroups.has(group);
        const report = (node, target, reason) =>
            context.report({
                node,
                messageId: 'dependency',
                data: { owner: filename, target, reason },
            });
        const check = node => {
            if (!node) return;
            const specifier =
                node.value ??
                (node.type === 'TemplateLiteral' && node.expressions.length === 0
                    ? node.quasis[0].value.cooked
                    : undefined);
            if (typeof specifier !== 'string') {
                if (shared)
                    report(
                        node,
                        'a computed module path',
                        'Shared UI and theme dependencies must have statically checkable owners.',
                    );
                return;
            }
            const clean = specifier.split(/[?#]/).filter(Boolean);
            // #base is an alias, not a URL fragment.
            const spec = specifier.startsWith('#base/')
                ? specifier.slice(6).split(/[?#]/)[0]
                : clean[0];
            const target = specifier.startsWith('#base/')
                ? path.resolve(sourceRoot, spec)
                : specifier.startsWith('.')
                  ? path.resolve(path.dirname(context.filename), spec)
                  : undefined;
            const resolved = target ? relative(target) : specifier;
            const [targetLayer, targetGroup] = resolved.split('/');
            const headlessFeature =
                layer === 'features' &&
                (/\.(?:state|handler)\.svelte\.ts$/.test(filename) ||
                    filename.endsWith('.policy.ts') ||
                    filename.endsWith('/handlers/register.svelte.ts') ||
                    filename.endsWith('/api.ts'));
            if (
                headlessFeature &&
                resolved.endsWith('.svelte') &&
                !(target && existsSync(`${target}.ts`))
            ) {
                report(
                    node,
                    resolved,
                    'State, handlers and headless feature APIs cannot import view components.',
                );
            } else if (
                headlessFeature &&
                targetLayer === 'features' &&
                /^features\/[^/]+(?:\/index(?:\.ts)?)?$/.test(resolved)
            ) {
                report(
                    node,
                    resolved,
                    'Headless APIs must not import a feature view entry.',
                );
            } else if (targetLayer === 'core') {
                report(
                    node,
                    resolved,
                    'The core layer was removed. Use the owning domain or runtime service.',
                );
            } else if (
                targetLayer === 'features' &&
                resolved.includes('/handlers/') &&
                path.posix.dirname(filename) !== path.posix.dirname(resolved) &&
                !(
                    resolved === `features/${targetGroup}/handlers/register.svelte` ||
                    resolved === `features/${targetGroup}/handlers/register.svelte.ts`
                )
            ) {
                report(
                    node,
                    resolved,
                    'Register handlers through the domain handlers/register.svelte entry, not individual packet modules.',
                );
            } else if (
                layer === 'ui' &&
                targetLayer === 'features' &&
                !/^features\/[^/]+\/api(?:\.ts)?$/.test(resolved)
            ) {
                report(
                    node,
                    resolved,
                    'Game-aware shared UI may use a headless domain API only.',
                );
            } else if (target && /(^|\/)scripts\//.test(resolved)) {
                report(
                    node,
                    resolved,
                    'XML and import tooling are build inputs. Import the generated definition from its feature or shell owner.',
                );
            } else if (
                layer !== 'app' &&
                layer !== 'App.svelte' &&
                layer !== 'main.ts' &&
                targetLayer === 'app'
            ) {
                report(
                    node,
                    resolved,
                    'Only the application entry may depend on the shell.',
                );
            } else if (
                (layer === 'theme' ||
                    foundation ||
                    layer === 'runtime' ||
                    layer === 'lib') &&
                (targetLayer === 'features' || targetLayer === 'app')
            ) {
                report(
                    node,
                    resolved,
                    'Shared code cannot depend on a feature or the app shell.',
                );
            } else if (
                layer === 'features' &&
                targetLayer === 'features' &&
                group !== targetGroup &&
                !/^features\/[^/]+(?:\/(?:index|api)(?:\.ts)?)?$/.test(resolved)
            ) {
                report(
                    node,
                    resolved,
                    'Use the feature index for views or api.ts for headless actions.',
                );
            } else if (
                (layer === 'app' || layer === 'App.svelte' || layer === 'main.ts') &&
                targetLayer === 'features' &&
                !/^features\/[^/]+(?:\/(?:index|api)(?:\.ts)?|\/handlers\/register\.svelte(?:\.ts)?)?$/.test(
                    resolved,
                ) &&
                !(
                    filename === 'app/features/registry.ts' &&
                    resolved.endsWith('View.svelte')
                )
            ) {
                report(
                    node,
                    resolved,
                    'App uses domain APIs, view entries and handler registration entries; feature implementations remain private.',
                );
            } else if (layer === 'lib' && targetLayer === 'runtime') {
                report(
                    node,
                    resolved,
                    'Generic utilities cannot depend on Nitro services or domains.',
                );
            } else if (
                (layer === 'theme' || foundation) &&
                (targetLayer === 'runtime' ||
                    (layer === 'theme' && targetLayer === 'ui') ||
                    (foundation &&
                        targetLayer === 'ui' &&
                        !foundationGroups.has(targetGroup) &&
                        resolved !== 'ui/Theme.svelte') ||
                    /^@nitrodevco\/nitro-(renderer|packets)(\/|$)/.test(resolved))
            ) {
                report(
                    node,
                    resolved,
                    layer === 'theme'
                        ? 'Theme owns pure styling data, never runtime or components.'
                        : 'Basic controls, surfaces and layout cannot depend on game state or composed UI.',
                );
            } else if (
                (layer === 'runtime' || layer === 'lib') &&
                (targetLayer === 'ui' || targetLayer === 'theme')
            ) {
                report(
                    node,
                    resolved,
                    'Headless layers cannot depend on presentation.',
                );
            }
        };
        return {
            Program(node) {
                let reason;
                if (layer === 'core') {
                    reason =
                        'The core layer was removed. Place domain code in features and technical services in runtime.';
                } else if (
                    filename.split('/').includes('handlers') &&
                    (!/^features\/[^/]+\/handlers\//.test(filename) ||
                        filename.split('/').filter(part => part === 'handlers')
                            .length !== 1)
                ) {
                    reason =
                        'Each domain has one handlers/ folder directly under features/<domain>/.';
                } else if (
                    /\.handler\.svelte\.ts$/.test(filename) &&
                    (layer !== 'features' ||
                        !/^features\/[^/]+\/handlers\/[^/]+\.handler\.svelte\.ts$/.test(
                            filename,
                        ))
                ) {
                    reason =
                        'Packet handlers live only in features/<domain>/handlers/. Each domain has one handler folder.';
                } else if (
                    layer === 'runtime' &&
                    (filename.endsWith('.svelte') ||
                        filename.split('/').length < 3 ||
                        ![
                            'net',
                            'boot',
                            'session',
                            'config',
                            'assets',
                            'localization',
                            'stage',
                            'windows',
                            'diagnostics',
                        ].includes(group))
                ) {
                    reason =
                        'Runtime contains technical services only; domain state and packet handlers belong to features.';
                } else if (layer === 'features' && filename.split('/').length < 3) {
                    reason =
                        'Features contains feature folders only. Application registration belongs in app/.';
                } else if (
                    layer === 'ui' &&
                    filename !== 'ui/Theme.svelte' &&
                    (!uiGroups.has(group) || filename.split('/').length < 3)
                ) {
                    reason =
                        'Place shared UI in controls/, surfaces/, windows/, overlays/, avatar/, room/ or layout/. Theme.svelte is the only root component.';
                } else if (layer === 'theme' && /\.svelte(?:\.ts)?$/.test(filename)) {
                    reason =
                        'Theme contains styling data only. Place shared components in ui/.';
                } else if (
                    layer === 'theme' &&
                    filename !== 'theme/selection.ts' &&
                    group !== 'skins'
                ) {
                    reason =
                        'Place shared skin metadata in theme/skins/ and CSS in theme/styles/. Only selection.ts belongs at the theme TypeScript root.';
                } else if (
                    shared &&
                    filename !== 'ui/room/productPreviewLayout.generated.ts' &&
                    (/\.generated\./.test(filename) ||
                        /(?:^|\n)\/\/ Generated from /i.test(context.sourceCode.text))
                ) {
                    reason =
                        'Generated XML layouts belong to their feature or shell owner, never shared ui/ or theme/.';
                } else if (
                    shared &&
                    /(?:\.state\.svelte|\.handler\.svelte|\.policy)\.ts$/.test(filename)
                ) {
                    reason =
                        'Game state, packet handlers and room policies belong in their owning feature domain.';
                } else if (shared && path.basename(filename) === 'index.ts') {
                    reason =
                        'Import shared components and skin modules directly; barrels belong only to feature public surfaces.';
                }
                if (reason)
                    context.report({ node, messageId: 'placement', data: { reason } });
            },
            ImportDeclaration: node => check(node.source),
            ExportNamedDeclaration: node => check(node.source),
            ExportAllDeclaration: node => check(node.source),
            ImportExpression: node => check(node.source),
            TSImportType: node => check(node.source),
            CallExpression(node) {
                if (node.callee.type === 'Identifier' && node.callee.name === 'require')
                    check(node.arguments[0]);
            },
        };
    },
};
