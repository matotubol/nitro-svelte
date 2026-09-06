import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'bun:test';
import { generateAvatarEditor } from '../importAvatarEditor';
const content = await readFile(
    new URL('../sources/avatarEditorContent.xml', import.meta.url),
    'utf8',
);
const wardrobe = await readFile(
    new URL('../sources/avatarEditorWardrobe.xml', import.meta.url),
    'utf8',
);
const frame = await readFile(
    new URL('../sources/avatarEditorFrame.xml', import.meta.url),
    'utf8',
);
const outfit = await readFile(
    new URL('../sources/avatarEditorOutfit.xml', import.meta.url),
    'utf8',
);
const effect = await readFile(
    new URL('../sources/avatarEditorEffect.xml', import.meta.url),
    'utf8',
);
describe('avatar editor XML import', () => {
    it('retains bitmap wrappers separately from the tab skin and preserves Effects artwork geometry', () => {
        const output = generateAvatarEditor(content, wardrobe, frame, outfit, effect);
        const layout = JSON.parse(
            output.slice(output.indexOf('{'), output.lastIndexOf(' as const;')),
        );
        expect(layout.tabs[0].iconFrame).toEqual({
            x: 1,
            y: -5,
            width: 52,
            height: 42,
        });
        expect(layout.effectsIcon).toEqual({ x: 0, y: 0, width: 47, height: 35 });
        expect(layout.effectsTitle).toEqual({ x: 40, y: 4, width: 169, height: 26 });
        expect(layout.regions.save).toEqual({ x: 357, y: 443, width: 122, height: 28 });
        expect(layout.regions.preview).toEqual({
            x: 352,
            y: 158,
            width: 125,
            height: 210,
        });
    });
    it('preserves source tab ordering, thumbnail sizes and seven wardrobe rows', () => {
        const output = generateAvatarEditor(content, wardrobe, frame, outfit, effect);
        expect(output).toContain('"rows": 7');
        expect(output).toContain('"width": 50');
        expect(output.indexOf('"id": "misc"')).toBeLessThan(
            output.indexOf('"id": "hotlooks"'),
        );
    });
    it('rejects unrelated or unsafe XML', () => {
        expect(() =>
            generateAvatarEditor('<layout/>', wardrobe, frame, outfit, effect),
        ).toThrow();
        expect(() =>
            generateAvatarEditor(
                '<!DOCTYPE x>' + content,
                wardrobe,
                frame,
                outfit,
                effect,
            ),
        ).toThrow();
    });
});
