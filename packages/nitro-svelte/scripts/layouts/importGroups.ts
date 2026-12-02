import { readdir, readFile, writeFile } from 'node:fs/promises';
import { readXmlLayout } from './xmlRegions';

const source = new URL('./sources/groups/', import.meta.url);
const lines = [
    '// Generated from scripts/layouts/sources/groups by importGroups.ts.',
    'export const groupLayouts = {',
];
for (const file of (await readdir(source))
    .filter(file => file.endsWith('.xml'))
    .sort()) {
    const layout = await readXmlLayout(new URL(file, source));
    const { regions, ...root } = layout;
    lines.push(
        `    ${file.slice(0, -4)}: ${JSON.stringify(root).slice(0, -1)}, regions: {`,
    );

    for (const [key, region] of Object.entries(regions))
        lines.push(
            '        ' + JSON.stringify(key) + ': ' + JSON.stringify(region) + ',',
        );
    lines.push('    } },');
}
lines.push('} as const;', '');
const target = new URL(
    '../../src/features/groups/groupLayouts.generated.ts',
    import.meta.url,
);
const result = lines.join('\n');
if (process.argv.includes('--check')) {
    if ((await readFile(target, 'utf8')).replace(/\r\n/g, '\n') !== result)
        throw new Error('Group layouts are stale.');
} else await writeFile(target, result);
