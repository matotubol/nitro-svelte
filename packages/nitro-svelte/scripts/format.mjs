import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

const root = fileURLToPath(new URL('../', import.meta.url));
const write = process.argv.includes('--write');
let failures = 0;
async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            await visit(file);
            continue;
        }
        if (!/\.(ts|svelte|css)$/.test(file)) continue;
        const source = await readFile(file, 'utf8');
        if (/^\s*\/\/ Generated (?:from|by) /m.test(source)) continue;
        const options = { ...(await prettier.resolveConfig(file)), filepath: file };
        const formatted = await prettier.format(source, options);
        if (formatted === source) continue;
        if (write) await writeFile(file, formatted);
        else {
            console.error(path.relative(root, file));
            failures++;
        }
    }
}
await visit(path.join(root, 'src'));
if (failures) process.exitCode = 1;
else
    console.log(
        write
            ? 'Handwritten source formatted.'
            : 'Handwritten source formatting is clean.',
    );
