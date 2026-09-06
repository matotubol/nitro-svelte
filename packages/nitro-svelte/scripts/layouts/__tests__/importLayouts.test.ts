import { afterEach, describe, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import {
    findExportLayout,
    generateCatalogLayout,
    parseLayoutXml,
    checkGeneratedLayout,
} from '../importLayouts';

const source = await readFile(
    new URL('../sources/catalogDefault.xml', import.meta.url),
    'utf8',
);
const directories: string[] = [];
afterEach(async () => {
    const temporaryRoot = await realpath(tmpdir());
    for (const directory of directories.splice(0)) {
        const resolved = await realpath(directory);
        if (
            dirname(resolved) !== temporaryRoot ||
            !basename(resolved).startsWith('nitro-layout-')
        ) {
            throw new Error(
                `Refusing cleanup outside the test temporary directory: ${resolved}`,
            );
        }
        await rm(resolved, { recursive: true });
    }
});

describe('catalog layout import', () => {
    test('extracts deterministic geometry without typography or source machine paths', () => {
        const generated = generateCatalogLayout(source);
        expect(generated).toBe(generateCatalogLayout(source));
        expect(generated).toContain('width: 360');
        expect(generated).toContain('height: 460');
        expect(generated).toContain('y: 405');
        expect(generated).toContain('height: 55');
        expect(generated).toContain("vertical: 'end'");
        expect(generated).not.toMatch(/font|text_style|[A-Z]:\\/);
    });

    test('rejects malformed XML and declaration-based entities', () => {
        expect(() => parseLayoutXml('<layout><window></layout>')).toThrow(
            'Malformed XML',
        );
        expect(() =>
            parseLayoutXml('<!DOCTYPE layout SYSTEM "file:///secret"><layout/>'),
        ).toThrow('forbidden');
        expect(() =>
            parseLayoutXml('<!ENTITY secret SYSTEM "file:///secret"><layout/>'),
        ).toThrow('forbidden');
    });

    test('rejects missing and duplicate direct slots', () => {
        expect(() =>
            generateCatalogLayout(
                source.replace('name="productViewWidget"', 'name="otherWidget"'),
            ),
        ).toThrow('Missing required slot');
        expect(() =>
            generateCatalogLayout(
                source.replace('name="colourGridWidget"', 'name="itemGridWidget"'),
            ),
        ).toThrow('Duplicate child name');
    });

    test('nested names cannot satisfy required direct slots', () => {
        const changed = source
            .replace('name="productViewWidget"', 'name="otherWidget"')
            .replace(
                'name="unique_item_overlay_container"',
                'name="productViewWidget"',
            );
        expect(() => generateCatalogLayout(changed)).toThrow('Missing required slot');
    });

    test('rejects malformed and out-of-bounds geometry', () => {
        expect(() =>
            generateCatalogLayout(
                source.replace('width="360" height="240"', 'width="NaN" height="240"'),
            ),
        ).toThrow('Invalid');
        expect(() =>
            generateCatalogLayout(
                source.replace('width="360" height="240"', 'width="361" height="240"'),
            ),
        ).toThrow('outside layout');
        expect(() =>
            generateCatalogLayout(
                source.replace('width="360" height="240"', 'width="-1" height="240"'),
            ),
        ).toThrow('Invalid');
    });

    test('discovers renamed xml or bin by layout name and rejects ambiguous exports', async () => {
        const directory = await mkdtemp(join(tmpdir(), 'nitro-layout-'));
        directories.push(directory);
        await writeFile(join(directory, 'unrelated.xml'), '<other/>');
        await writeFile(join(directory, 'renamed.bin'), source);
        expect(await findExportLayout(directory)).toBe(source);
        await writeFile(join(directory, 'duplicate.xml'), source);
        await expect(findExportLayout(directory)).rejects.toThrow('found 2');
    });

    test('accepts an export root and reports missing candidates', async () => {
        const directory = await mkdtemp(join(tmpdir(), 'nitro-layout-'));
        directories.push(directory);
        const binaryData = join(directory, 'binaryData');
        await mkdir(binaryData);
        await expect(findExportLayout(directory)).rejects.toThrow('found 0');
        await writeFile(join(binaryData, 'renamed.xml'), source);
        expect(await findExportLayout(directory)).toBe(source);
        expect(await findExportLayout(binaryData)).toBe(source);
    });

    test('check tolerates checkout line endings but rejects stale output', () => {
        const generated = generateCatalogLayout(source);
        expect(() =>
            checkGeneratedLayout(generated.replace(/\n/g, '\r\n'), generated),
        ).not.toThrow();
        expect(() =>
            checkGeneratedLayout(generated.replace('y: 405', 'y: 400'), generated),
        ).toThrow('stale');
    });
});
