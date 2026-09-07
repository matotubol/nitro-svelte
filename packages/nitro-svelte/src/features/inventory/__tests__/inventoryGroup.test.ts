import { FurnitureSpecialType } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import type { InventoryStrip } from '../inventoryGroup';
import {
    addItems,
    clearUnseen,
    EMPTY_STRIP,
    findGroup,
    insertItems,
    removeItems,
    topItem,
} from '../inventoryGroup';
import { item, stuff } from './inventoryFixtures';

const loaded = (...items: ReturnType<typeof item>[]): InventoryStrip =>
    insertItems(EMPTY_STRIP, items);

const counts = (strip: InventoryStrip): number[] =>
    strip.groups.map(group => group.items.length);

it.each([
    FurnitureSpecialType.Floor,
    FurnitureSpecialType.WallPaper,
    FurnitureSpecialType.Landscape,
])('stacks surface category %s only with the same material variant', category => {
    const strip = loaded(
        item(1, { category, stuffData: stuff({ legacy: '1.1' }) }),
        item(2, { category, stuffData: stuff({ legacy: '1.3' }) }),
        item(3, { category, stuffData: stuff({ legacy: '1.1' }) }),
    );
    expect(counts(strip)).toEqual([2, 1]);
});

describe('insertItems', () => {
    it('folds identical groupable furniture into one stack', () => {
        const strip = loaded(item(1), item(2), item(3));

        expect(strip.groups).toHaveLength(1);
        expect(strip.groups[0].items).toHaveLength(3);
    });

    it('keeps a different sprite, and a wall copy of the same sprite, apart', () => {
        const strip = loaded(
            item(1),
            item(2, { spriteId: 11 }),
            item(3, { isWallItem: true }),
        );

        expect(strip.groups).toHaveLength(3);
    });

    it('gives every ungroupable item its own stack', () => {
        const strip = loaded(
            item(1, { isGroupable: false }),
            item(2, { isGroupable: false }),
        );

        expect(counts(strip)).toEqual([1, 1]);
    });

    it('stacks seeds by rarity even though the server sends them ungroupable', () => {
        const seed = (id: number, rarity: number) =>
            item(id, {
                isGroupable: false,
                category: FurnitureSpecialType.MonsterplantSeed,
                stuffData: stuff({ rarity }),
            });

        const strip = loaded(seed(1, 3), seed(2, 3), seed(3, 7));

        expect(counts(strip)).toEqual([2, 1]);
    });

    it('stacks posters per poster number', () => {
        const poster = (id: number, legacy: string) =>
            item(id, {
                category: FurnitureSpecialType.Poster,
                stuffData: stuff({ legacy }),
            });

        const strip = loaded(poster(1, '4'), poster(2, '4'), poster(3, '9'));

        expect(counts(strip)).toEqual([2, 1]);
    });

    it('leaves nothing marked unseen: a full list is not news', () => {
        const strip = loaded(item(1));

        expect(strip.groups[0].hasUnseenItems).toBe(false);
    });

    it('is a diff, not a replacement: an untouched group keeps its identity and id', () => {
        const before = loaded(item(1), item(2, { spriteId: 11 }));
        const kept = before.groups[0];

        const after = insertItems(before, [item(1), item(3, { spriteId: 12 })]);

        // the surviving stack is the very same object, so its tile does not churn
        expect(after.groups[0]).toBe(kept);
        // and the group that vanished from the server's list is gone from the grid
        expect(after.groups.map(group => group.spriteId)).toEqual([10, 12]);
    });

    it('hands out a fresh group id for every stack that ever appears', () => {
        const first = loaded(item(1));
        const second = insertItems(first, [item(2, { spriteId: 11 })]);

        expect(second.groups[0].groupId).not.toBe(second.groups[1]?.groupId);
        expect(second.nextGroupId).toBeGreaterThan(first.nextGroupId);
    });
});

describe('addItems', () => {
    it('marks the stack unseen and floats it to the head of the grid', () => {
        const strip = loaded(item(1), item(2, { spriteId: 11 }));
        const pushed = addItems(strip, [item(3, { spriteId: 11 })]);

        expect(pushed.groups[0].spriteId).toBe(11);
        expect(pushed.groups[0].hasUnseenItems).toBe(true);
        expect(pushed.groups[1].hasUnseenItems).toBe(false);
    });

    it('updates an item already on the grid rather than duplicating it', () => {
        const strip = loaded(item(1, { isGroupable: false }));
        const pushed = addItems(strip, [item(1, { isGroupable: false, extra: 7 })]);

        expect(pushed.groups).toHaveLength(1);
        expect(pushed.groups[0].items).toHaveLength(1);
        expect(topItem(pushed.groups[0])?.extra).toBe(7);
    });

    it('leaves the strip alone when there is nothing to add', () => {
        const strip = loaded(item(1));

        expect(addItems(strip, [])).toBe(strip);
    });
});

describe('removeItems', () => {
    it('drops an emptied stack out of the grid entirely', () => {
        const strip = loaded(item(1), item(2, { spriteId: 11 }));
        const after = removeItems(strip, [2]);

        expect(after.groups).toHaveLength(1);
        expect(after.groups[0].spriteId).toBe(10);
    });

    it('keeps the stack when only part of it goes', () => {
        const strip = loaded(item(1), item(2), item(3));
        const after = removeItems(strip, [2]);

        expect(counts(after)).toEqual([2]);
    });

    it('returns the same strip when nothing matched', () => {
        const strip = loaded(item(1));

        expect(removeItems(strip, [99])).toBe(strip);
        expect(removeItems(strip, [])).toBe(strip);
    });
});

describe('clearUnseen', () => {
    it('clears every marker and leaves an already-clean strip untouched', () => {
        const pushed = addItems(loaded(item(1)), [item(2, { spriteId: 11 })]);
        const seen = clearUnseen(pushed);

        expect(seen.groups.some(group => group.hasUnseenItems)).toBe(false);
        expect(clearUnseen(seen)).toBe(seen);
    });
});

describe('lookups', () => {
    it('finds a group by id and peeks the top of its stack', () => {
        const strip = loaded(item(1), item(2));
        const group = findGroup(strip, strip.groups[0].groupId);

        expect(group).toBeDefined();
        expect(topItem(group!)?.itemId).toBe(2);
        expect(findGroup(strip, -1)).toBeUndefined();
    });
});
