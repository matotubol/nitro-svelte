import { describe, expect, it, vi } from 'vitest';
import {
    FurnitureSpecialType,
    FurnitureTypeEnum,
    LegacyDataType,
    StringDataType,
} from '@nitrodevco/nitro-api';
import { canOfferFurniture, tradeGroups } from '../tradingModel';
import type { TradeFurniture } from '../tradingModel';

const furniture = (
    id: number,
    overrides: Partial<TradeFurniture> = {},
): TradeFurniture => ({
    itemId: id,

    spriteId: 10,
    type: FurnitureTypeEnum.Floor,
    category: FurnitureSpecialType.Default,
    stuffData: new LegacyDataType(),
    isGroupable: true,
    isTradeable: true,
    isWallItem: false,
    ...overrides,
});
describe('AS3 trading slots', () => {
    it('uses only guild identity fields 1–4 when grouping', () => {
        const data = (values: string[]) => {
            const result = new StringDataType();
            result.setValue(values);
            return result;
        };
        const a = furniture(1, {
            category: FurnitureSpecialType.GuildFurni,
            stuffData: data(['0', '1', '2', '3', '4', 'extra']),
        });
        const b = furniture(2, {
            category: FurnitureSpecialType.GuildFurni,
            stuffData: data(['1', '1', '2', '3', '4', 'different']),
        });
        const c = furniture(3, {
            category: FurnitureSpecialType.GuildFurni,
            stuffData: data(['0', '9', '2', '3', '4']),
        });
        expect(tradeGroups([a, b, c]).map(group => group.length)).toEqual([2, 1]);
    });
    it('caps individual copies at 1,500 even when they share one group', () => {
        const items = Array.from({ length: 1500 }, (_, i) => furniture(i + 1));
        expect(canOfferFurniture(furniture(1501), items.slice(0, -1))).toBe(true);
        expect(canOfferFurniture(furniture(1501), items)).toBe(false);
    });
    it('limits to nine groups but allows more copies of an existing group', () => {
        const items = Array.from({ length: 9 }, (_, i) =>
            furniture(i + 1, { spriteId: i + 1 }),
        );
        expect(canOfferFurniture(furniture(50, { spriteId: 50 }), items)).toBe(false);
        expect(canOfferFurniture(furniture(51, { spriteId: 1 }), items)).toBe(true);
        expect(canOfferFurniture(items[0], items)).toBe(false);
        expect(canOfferFurniture(furniture(52, { isTradeable: false }), [])).toBe(
            false,
        );
    });
    it('does not stack non-groupable furniture or different poster variants', () => {
        expect(
            tradeGroups([
                furniture(1, { isGroupable: false }),
                furniture(2, { isGroupable: false }),
            ]),
        ).toHaveLength(2);
        const a = new LegacyDataType();
        const b = new LegacyDataType();
        vi.spyOn(a, 'getLegacyString').mockReturnValue('1');
        vi.spyOn(b, 'getLegacyString').mockReturnValue('2');
        expect(
            tradeGroups([
                furniture(1, { category: FurnitureSpecialType.Poster, stuffData: a }),
                furniture(2, { category: FurnitureSpecialType.Poster, stuffData: b }),
            ]),
        ).toHaveLength(2);
    });
});
