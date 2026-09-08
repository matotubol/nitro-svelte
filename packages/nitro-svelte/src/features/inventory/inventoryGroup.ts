import type { IObjectData } from '@nitrodevco/nitro-api';
import { FurnitureSpecialType } from '@nitrodevco/nitro-api';

import type { InventoryItem } from './inventoryItem';

/*
 * The stack rules from `FurniModel.addOrUpdateItem`: identical furniture folds into one
 * thumbnail carrying a count, and only the shared presentation data is lifted onto the
 * group — everything per-item stays in `items`.
 */
export type InventoryGroup = {
    readonly groupId: number;
    readonly spriteId: number;
    readonly category: FurnitureSpecialType;
    readonly isWallItem: boolean;
    readonly isGroupable: boolean;
    readonly stuffData: IObjectData;
    readonly extra: number;
    /** something in this stack arrived after the full list: the tile is marked */
    readonly hasUnseenItems: boolean;
    readonly items: readonly InventoryItem[];
};

/*
 * The whole strip, swapped wholesale into `$state.raw` (CONTRIBUTION.md, Lifetime and ownership). `nextGroupId`
 * rides along because a group keeps its identity for as long as it holds any item, and
 * the selection, the placement run and the grid keys all point at it.
 */
export type InventoryStrip = {
    readonly groups: readonly InventoryGroup[];
    readonly nextGroupId: number;
};

export const EMPTY_STRIP: InventoryStrip = { groups: [], nextGroupId: 1 };

export const findGroup = (
    strip: InventoryStrip,
    groupId: number,
): InventoryGroup | undefined => strip.groups.find(group => group.groupId === groupId);

/** `GroupItem.peek` — the top of the stack, which is what a fresh selection points at. */
export const topItem = (group: InventoryGroup): InventoryItem | undefined =>
    group.items[group.items.length - 1];

/*
 * `addOrUpdateItem` routes seeds and chests down the groupable path whatever the item's
 * own flag says: the server sends them ungrouped, and the strip would otherwise list
 * forty identical seeds.
 */
const isGroupableCategory = (item: InventoryItem): boolean =>
    item.isGroupable ||
    item.category === FurnitureSpecialType.MonsterplantSeed ||
    item.category === FurnitureSpecialType.FurniChest ||
    item.category === FurnitureSpecialType.CoinsChest;

const canGroupWith = (group: InventoryGroup, item: InventoryItem): boolean => {
    // seeds only stack with seeds of the same rarity, groupable flag or not
    if (item.category === FurnitureSpecialType.MonsterplantSeed) {
        return group.stuffData.rarityLevel === item.stuffData.rarityLevel;
    }

    if (!group.isGroupable) return false;

    // Posters and surfaces stack per variant; guild furni uses its whole stuff data.
    if (
        [
            FurnitureSpecialType.Poster,
            FurnitureSpecialType.Floor,
            FurnitureSpecialType.WallPaper,
            FurnitureSpecialType.Landscape,
        ].includes(item.category)
    ) {
        return group.stuffData.getLegacyString() === item.stuffData.getLegacyString();
    }

    if (item.category === FurnitureSpecialType.GuildFurni) {
        return item.stuffData.compare(group.stuffData);
    }

    return true;
};

/*
 * Grouping candidates always share sprite id and surface, so the draft buckets on that
 * pair: folding a two-thousand-item strip stays linear instead of rescanning every group
 * once per item.
 *
 * A slot is a mutable cell around an immutable group. The order of `slots` IS the grid
 * order (unseen stacks float to the head), and a slot the pass never touches hands back
 * the very same group object, so an untouched tile does not churn.
 */
type Slot = { group: InventoryGroup };

const bucketKey = (spriteId: number, isWallItem: boolean): string =>
    `${spriteId}:${isWallItem ? 'w' : 'f'}`;

class StripDraft {
    private readonly slots: Slot[];
    private readonly buckets = new Map<string, Slot[]>();
    private nextGroupId: number;

    constructor(strip: InventoryStrip) {
        this.slots = strip.groups.map(group => ({ group }));
        this.nextGroupId = strip.nextGroupId;

        for (const slot of this.slots) {
            this.bucket(slot.group.spriteId, slot.group.isWallItem).push(slot);
        }
    }

    /*
     * `addOrUpdateItem(item, isFromList)`: an item that did not arrive with the full
     * strip counts as unseen, which marks its tile and floats the stack to the head.
     */
    push(item: InventoryItem, isUnseen: boolean): void {
        const bucket = this.bucket(item.spriteId, item.isWallItem);
        // an ungroupable item only ever updates the entry it already sits in
        const target = isGroupableCategory(item)
            ? bucket.find(
                  slot => slot.group.items.length && canGroupWith(slot.group, item),
              )
            : bucket.find(slot =>
                  slot.group.items.some(existing => existing.itemId === item.itemId),
              );

        if (target) {
            const index = target.group.items.findIndex(x => x.itemId === item.itemId);
            const items = [...target.group.items];

            if (index === -1) items.push(item);
            else items[index] = item;

            target.group = {
                ...target.group,
                items,
                hasUnseenItems: target.group.hasUnseenItems || isUnseen,
            };

            // `moveItemToTop`
            if (isUnseen) {
                this.slots.unshift(...this.slots.splice(this.slots.indexOf(target), 1));
            }

            return;
        }

        const slot: Slot = {
            group: {
                groupId: this.nextGroupId++,
                spriteId: item.spriteId,
                category: item.category,
                isWallItem: item.isWallItem,
                isGroupable: item.isGroupable,
                stuffData: item.stuffData,
                extra: item.extra,
                hasUnseenItems: isUnseen,
                items: [item],
            },
        };

        // `addItemToTop` / `addItemToBottom`
        if (isUnseen) this.slots.unshift(slot);
        else this.slots.push(slot);

        bucket.push(slot);
    }

    toStrip(): InventoryStrip {
        return {
            // a group emptied by an update leaves the grid entirely
            groups: this.slots
                .filter(slot => slot.group.items.length)
                .map(slot => slot.group),
            nextGroupId: this.nextGroupId,
        };
    }

    private bucket(spriteId: number, isWallItem: boolean): Slot[] {
        const key = bucketKey(spriteId, isWallItem);
        let bucket = this.buckets.get(key);

        if (!bucket) {
            bucket = [];

            this.buckets.set(key, bucket);
        }

        return bucket;
    }
}

/** A push from the server after the strip loaded: every item in it counts as unseen. */
export const addItems = (
    strip: InventoryStrip,
    items: readonly InventoryItem[],
): InventoryStrip => {
    if (!items.length) return strip;

    const draft = new StripDraft(strip);

    for (const item of items) draft.push(item, true);

    return draft.toStrip();
};

/*
 * `FurniModel.insertFurniture`: the full list is a diff against what is already on the
 * grid, not a replacement, so untouched groups — and with them the current selection and
 * any placement run in flight — survive a reload.
 */
export const insertItems = (
    strip: InventoryStrip,
    items: readonly InventoryItem[],
): InventoryStrip => {
    const incoming = new Set(items.map(item => item.itemId));
    const known = new Set<number>();
    const retained: InventoryGroup[] = [];

    for (const group of strip.groups) {
        for (const item of group.items) known.add(item.itemId);

        const kept = group.items.filter(item => incoming.has(item.itemId));

        if (!kept.length) continue;

        retained.push(
            kept.length === group.items.length ? group : { ...group, items: kept },
        );
    }

    const draft = new StripDraft({ groups: retained, nextGroupId: strip.nextGroupId });

    for (const item of items) {
        if (known.has(item.itemId)) continue;

        // nothing in a full list is news to the player: it all arrives already seen
        draft.push(item, false);
    }

    return draft.toStrip();
};

export const removeItems = (
    strip: InventoryStrip,
    itemIds: readonly number[],
): InventoryStrip => {
    if (!itemIds.length) return strip;

    const removing = new Set(itemIds);
    const groups: InventoryGroup[] = [];

    let changed = false;

    for (const group of strip.groups) {
        const kept = group.items.filter(item => !removing.has(item.itemId));

        if (kept.length === group.items.length) {
            groups.push(group);

            continue;
        }

        changed = true;

        if (kept.length) groups.push({ ...group, items: kept });
    }

    return changed ? { ...strip, groups } : strip;
};

/** `FurniModel.resetUnseenItems`: the markers go once the strip has been looked at. */
export const clearUnseen = (strip: InventoryStrip): InventoryStrip => {
    if (!strip.groups.some(group => group.hasUnseenItems)) return strip;

    return {
        ...strip,
        groups: strip.groups.map(group =>
            group.hasUnseenItems ? { ...group, hasUnseenItems: false } : group,
        ),
    };
};
