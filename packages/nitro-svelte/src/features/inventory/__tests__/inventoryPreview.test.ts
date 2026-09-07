import { FurnitureSpecialType } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';
import { inventoryPreviewContent } from '../inventoryPreview';
import { item, stuff } from './inventoryFixtures';

describe('inventory room preview', () => {
    it('uses owned floor data and extras, including clothing furniture, without an avatar', () => {
        const owned = item(1, {
            category: FurnitureSpecialType.FigurePurchasableSet,
            stuffData: stuff({ state: 2, unique: 31 }),
            extra: 7,
        });
        const content = inventoryPreviewContent(owned)!;
        expect(content.kind).toBe('floor');
        expect(content.roomStyle?.wallsVisible).toBe(false);
        expect(content.automaticStateChange).toBe(false);
        if (content.kind !== 'floor') throw new Error('Expected floor item');
        expect(content.objectData).toBe(owned.stuffData);
        expect(content.extra).toBe(7);
    });
    it('uses the selected photo instance rather than another item in its stack', () => {
        const first = item(1, {
            isWallItem: true,
            stuffData: stuff({ legacy: 'photo-one' }),
        });
        const second = item(2, { ...first, stuffData: stuff({ legacy: 'photo-two' }) });
        expect(inventoryPreviewContent(first)).toMatchObject({
            kind: 'wall',
            extraParam: 'photo-one',
            roomStyle: { wallsVisible: true },
        });
        expect(inventoryPreviewContent(second)).toMatchObject({
            kind: 'wall',
            extraParam: 'photo-two',
        });
    });
    it.each([
        [FurnitureSpecialType.WallPaper, 'wall'],
        [FurnitureSpecialType.Floor, 'floor'],
        [FurnitureSpecialType.Landscape, 'landscape'],
    ] as const)('overrides only the selected room surface %s', (category, surface) => {
        const planes = { floor: '110', wall: '201', landscape: '1.1' };
        expect(
            inventoryPreviewContent(
                item(1, { category, stuffData: stuff({ legacy: 'new' }) }),
                planes,
                42,
            ),
        ).toMatchObject({
            kind: 'surface',
            ...planes,
            [surface]: 'new',
            windowClassId: surface === 'landscape' ? 42 : undefined,
        });
    });
    it('has no selected content when the strip is empty', () => {
        expect(inventoryPreviewContent(undefined)).toBeUndefined();
    });
});
