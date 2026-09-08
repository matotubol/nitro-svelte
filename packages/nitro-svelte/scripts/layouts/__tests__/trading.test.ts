import { describe, expect, it } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { generateTrading } from '../importTrading';
import { inventoryLayout } from '../../../src/features/inventory/layouts/inventoryLayout';

const xml = await readFile(new URL('../sources/trading.xml', import.meta.url), 'utf8');
describe('AS3 trading layout', () => {
    it('retains the inventory minimum and native, unstretched lock artwork', async () => {
        expect(inventoryLayout.minimumHeight).toBe(300);
        expect(xml).toContain('key="pivot_point" value="center"');
        expect(xml).toContain('key="stretched_x" value="false"');
        for (const [name, width, height] of [
            ['locked', 16, 20],
            ['unlocked', 22, 23],
        ] as const) {
            const png = await readFile(
                new URL(
                    `../../../public/assets/flash/inventory/trading/${name}.png`,
                    import.meta.url,
                ),
            );
            expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([
                width,
                height,
            ]);
        }
    });
    it('uses the original asymmetric sunk-border pieces rather than a uniform slice', async () => {
        const sizes = {
            'top-left': [12, 14],
            'top-center': [12, 14],
            'top-right': [6, 14],
            'center-left': [8, 12],
            'center-center': [21, 12],
            'center-right': [1, 12],
            'bottom-left': [8, 4],
            'bottom-center': [18, 4],
            'bottom-right': [4, 4],
        };
        for (const [name, size] of Object.entries(sizes)) {
            const png = await readFile(
                new URL(
                    `../../../public/assets/images/border/102-default-${name}.png`,
                    import.meta.url,
                ),
            );
            expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(size);
        }
    });
    it('retains the original offer grids and window width', () => {
        const output = generateTrading(xml);
        expect(output).toContain('"width": 478');
        expect(output).toContain('"item_grid_0"');
        expect(output).toContain('"item_grid_1"');
        expect(output).toContain('"width": 132');
    });
    it('rejects missing regions and malformed documents', () => {
        expect(() => generateTrading('<layout>')).toThrow();
        expect(() =>
            generateTrading(xml.replace('name="offers_1"', 'name="wrong"')),
        ).toThrow();
    });
});
