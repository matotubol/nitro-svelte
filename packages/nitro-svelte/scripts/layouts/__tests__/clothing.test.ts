import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { generateClothing } from '../importClothing';

test('clothing confirmation retains source frame, preview and action metrics', () => {
    const frame = readFileSync(
        new URL('../sources/clothingFrame.xml', import.meta.url),
        'utf8',
    );
    const content = readFileSync(
        new URL('../sources/clothingContent.xml', import.meta.url),
        'utf8',
    );
    const output = generateClothing(frame, content);
    const data = JSON.parse(
        output.split('export const clothingLayout = ')[1].split(' as const;')[0],
    );
    expect(data.frame).toEqual({ width: 388, height: 220 });
    expect(data.regions.avatar_preview).toEqual({
        x: 10,
        y: 10,
        width: 90,
        height: 130,
    });
    expect(data.regions.save_button).toEqual({
        x: 230,
        y: 112,
        width: 145,
        height: 28,
    });
    expect(() =>
        generateClothing(
            frame,
            content.replace('name="save_button"', 'name="missing"'),
        ),
    ).toThrow();
});
