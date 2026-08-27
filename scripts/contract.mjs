#!/usr/bin/env node
/* Executable form of PACKAGE-CONTRACT.md. Exit 1 on any violation. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = name => path.join(root, 'packages', name);
const rel = dir => path.relative(root, dir).replaceAll('\\', '/');

const grep = (mode, dir, pattern) => {
    try {
        return execFileSync('git', ['grep', mode, '--no-index', '-E', pattern, '--', dir], { cwd: root, encoding: 'utf8' })
            .split('\n').filter(Boolean);
    } catch {
        return [];
    }
};

const files = (dir, pattern) => grep('-rl', dir, pattern);

/* Matches `from 'x'`, `import('x')` and `export ... from 'x'` alike. */
const specifier = body => `(from|import[[:space:]]*\\()[[:space:]]*['\"]${body}`;

const clientRoots = [pkg('nitro-svelte/src')];
const packageRoots = ['nitro-api', 'nitro-packets', 'nitro-renderer', 'nitro-imager', 'nitro-svelte'].map(name => pkg(`${name}/src`));

const PIXI = "pixi\\.js(?:/[^'\"]*)?";

/*
 * A `from 'pixi.js'` statement, matched whole: prettier wraps a long `import type {...}`
 * across lines, and a line-by-line test would then read the closing `} from 'pixi.js';`
 * as a value import. The clause may not contain another import/export keyword, so two
 * adjacent statements can never be swallowed into one.
 */
const PIXI_FROM = new RegExp(`\\b(?:import|export)\\b((?:(?!\\bimport\\b|\\bexport\\b)[^;])*?)\\bfrom\\s*['"]${PIXI}['"]`, 'g');

/* Side-effect and dynamic forms name no specifiers, so they are values by construction. */
const PIXI_BARE = new RegExp(`\\bimport\\s*\\(\\s*['"]${PIXI}['"]|\\bimport\\s+['"]${PIXI}['"]`, 'g');

/* `import type { X }` and `import { type X }` are both type-only; `import X, { type Y }` is not. */
const isTypeOnly = clause => {
    const body = clause.trim();

    if (/^type\b/.test(body)) return true;

    const named = /^\{([^}]*)\}$/.exec(body);

    if (!named) return false;

    return named[1].split(',').map(part => part.trim()).filter(Boolean).every(part => /^type\b/.test(part));
};

const pixiValueUses = file => {
    const source = readFileSync(path.join(root, file), 'utf8');
    const shown = statement => `${file}: ${statement.trim().replaceAll(/\s+/g, ' ')}`;

    return [
        ...[...source.matchAll(PIXI_FROM)].filter(([, clause]) => !isTypeOnly(clause)).map(([statement]) => shown(statement)),
        ...[...source.matchAll(PIXI_BARE)].map(([statement]) => shown(statement)),
    ];
};

const checks = [
    {
        name: 'renderer must not know the protocol',
        roots: [pkg('nitro-renderer/src')],
        hits: roots => roots.flatMap(dir => files(dir, specifier("[^'\"]*nitro-packets"))),
    },
    {
        name: 'nitro-api must not import a sibling',
        roots: [pkg('nitro-api/src')],
        hits: roots => roots.flatMap(dir => files(dir, specifier('@nitrodevco/nitro-(renderer|packets|svelte)'))),
    },
    {
        name: 'nitro-api must not import pixi as a value',
        roots: [pkg('nitro-api/src')],
        hits: roots => roots
            .flatMap(dir => files(dir, "['\"]pixi\\.js(/[^'\"]*)?['\"]"))
            .flatMap(pixiValueUses),
    },
    {
        name: 'no deep imports into a sibling package',
        roots: packageRoots,
        hits: roots => roots.flatMap(dir => files(dir, "['\"]@nitrodevco/nitro-[a-z]+/")),
    },
    {
        name: 'no room geometry in the client',
        roots: clientRoots,
        hits: roots => roots
            .flatMap(dir => files(dir, 'gridX|screenToTile|isoProject'))
            .filter(f => !f.includes('__tests__')),
    },
    {
        name: 'nitro-svelte must not import nitro-react',
        roots: clientRoots,
        hits: roots => roots.flatMap(dir => files(dir, specifier("[^'\"]*nitro-react"))),
    },
    {
        name: 'every workspace import is declared',
        roots: packageRoots,
        hits: roots => {
            const bad = [];

            for (const dir of roots) {
                const name = path.basename(path.dirname(dir));
                const manifest = JSON.parse(readFileSync(path.join(pkg(name), 'package.json'), 'utf8'));
                const declared = new Set(Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies, ...manifest.devDependencies }));

                for (const sibling of ['nitro-api', 'nitro-packets', 'nitro-renderer']) {
                    if (sibling === name) continue;
                    if (!files(dir, specifier(`@nitrodevco/${sibling}`)).length) continue;
                    if (!declared.has(`@nitrodevco/${sibling}`)) bad.push(`${name} imports @nitrodevco/${sibling} but does not declare it`);
                }
            }

            return bad;
        },
    },
    {
        name: 'every shared dependency version comes from the catalog',
        roots: packageRoots,
        hits: roots => {
            const manifests = [
                ['<root>', JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))],
                ...roots.map(dir => {
                    const name = path.basename(path.dirname(dir));

                    return [name, JSON.parse(readFileSync(path.join(pkg(name), 'package.json'), 'utf8'))];
                }),
            ];

            const catalog = manifests[0][1].workspaces?.catalog ?? {};
            const bad = [];
            const pinned = new Map();

            for (const [name, manifest] of manifests) {
                const deps = { ...manifest.dependencies, ...manifest.peerDependencies, ...manifest.devDependencies };

                for (const [dep, range] of Object.entries(deps)) {
                    if (range.startsWith('workspace:') || range === 'catalog:') continue;

                    if (dep in catalog) {
                        bad.push(`${name} pins ${dep} to ${range}, but the catalog owns that version — use "catalog:"`);
                        continue;
                    }

                    pinned.set(dep, [...(pinned.get(dep) ?? []), `${name}=${range}`]);
                }
            }

            for (const [dep, where] of pinned) {
                if (where.length > 1) bad.push(`${dep} is pinned by ${where.length} packages (${where.join(', ')}) — move it to the root catalog`);
            }

            return bad;
        },
    },
];

/* A check that searches nothing reports "ok" forever, so prove the paths are live first. */
const unsearchable = roots => roots
    .filter(dir => !existsSync(dir) || !files(dir, '.').length)
    .map(dir => `search path is missing or empty: ${rel(dir)}`);

let failed = 0;

for (const check of checks) {
    const broken = unsearchable(check.roots);
    const violations = broken.length ? broken : check.hits(check.roots);

    if (!violations.length) {
        console.log(`  ok    ${check.name}`);
        continue;
    }

    failed += 1;
    console.error(`  FAIL  ${check.name}`);
    for (const violation of violations) console.error(`          ${violation}`);
}

if (failed) {
    console.error(`\n${failed} contract violation(s). See PACKAGE-CONTRACT.md.`);
    process.exit(1);
}

console.log('\ncontract clean');
