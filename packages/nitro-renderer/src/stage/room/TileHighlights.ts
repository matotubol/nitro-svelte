import type { RoomObjectHighlightEnum } from '@nitrodevco/nitro-api';

/*
 * The tiles a room is lighting for the editor (D-E41), as a set the stage keeps in step
 * with what the UI last asked for. Each lit tile is a tile-cursor object of its own —
 * the same asset the pointer's cursor draws, tinted through the object highlight the
 * furniture already carries — so this class owns no pixels: it decides which objects to
 * make, which to retint and which to drop, and hands the stage the ids.
 */

/** One tile to light and how hard; the UI's word, replaced wholesale on every call. */
export type TileHighlight = {
    readonly x: number;
    readonly y: number;
    readonly level: RoomObjectHighlightEnum;
};

/** A lit tile as the stage holds it: the object id it was given and the level it shows. */
export type TileHighlightEntry = {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly level: RoomObjectHighlightEnum;
};

/** What one call changes: objects to create, objects to retint, object ids to remove. */
export type TileHighlightPlan = {
    readonly added: readonly TileHighlightEntry[];
    readonly changed: readonly TileHighlightEntry[];
    readonly removed: readonly number[];
};

const keyOf = (x: number, y: number): string => `${String(x)},${String(y)}`;

export class TileHighlightSet {
    private readonly entries = new Map<string, TileHighlightEntry>();
    private nextId: number;

    /** Ids count down from `firstId`, which the stage keeps clear of every other special object. */
    constructor(firstId: number) {
        this.nextId = firstId;
    }

    get size(): number {
        return this.entries.size;
    }

    /** The difference between what is lit and what should be; the set moves to the new picture as it answers. */
    plan(tiles: readonly TileHighlight[]): TileHighlightPlan {
        const wanted = new Map<string, TileHighlight>();

        // the last word on a tile named twice wins, so a caller need not de-duplicate
        for (const tile of tiles) wanted.set(keyOf(tile.x, tile.y), tile);

        const added: TileHighlightEntry[] = [];
        const changed: TileHighlightEntry[] = [];
        const removed: number[] = [];

        for (const [key, entry] of this.entries) {
            if (wanted.has(key)) continue;

            removed.push(entry.id);
            this.entries.delete(key);
        }

        for (const [key, tile] of wanted) {
            const existing = this.entries.get(key);

            if (!existing) {
                const entry: TileHighlightEntry = { id: this.nextId--, x: tile.x, y: tile.y, level: tile.level };

                this.entries.set(key, entry);
                added.push(entry);

                continue;
            }

            if (existing.level === tile.level) continue;

            const entry: TileHighlightEntry = { ...existing, level: tile.level };

            this.entries.set(key, entry);
            changed.push(entry);
        }

        return { added, changed, removed };
    }

    /** An object the stage could not make is not lit; the next call asks for it again. */
    forget(id: number): void {
        for (const [key, entry] of this.entries) {
            if (entry.id !== id) continue;

            this.entries.delete(key);

            return;
        }
    }

    /** Everything at once, for a stage going away; the ids are the caller's to remove. */
    clear(): number[] {
        const ids = [...this.entries.values()].map(entry => entry.id);

        this.entries.clear();

        return ids;
    }
}
