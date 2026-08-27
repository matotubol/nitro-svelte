import { describe, expect, it } from 'vitest';

import { StackingHeightMap } from '../interaction/StackingHeightMap';

// wire encoding: low 14 bits are the height in 1/256 of a tile, 0x4000 blocks
// stacking, a negative short means "no tile here"
const tile = (height: number, blocked = false): number => ((height * 0x0100) | (blocked ? 0x4000 : 0));
const HOLE = -1;

// 4x4 of flat floor unless a row overrides it
const flat = (size = 4, height = 0): number[] => new Array<number>(size * size).fill(tile(height));

describe('StackingHeightMap', () => {
    it('decodes height, stacking-blocked and no-tile out of the packed short', () => {
        const map = new StackingHeightMap();

        map.setMap(2, 2, [tile(0), tile(1.5), tile(2, true), HOLE]);

        expect(map.width).toBe(2);
        expect(map.height).toBe(2);
        expect(map.getTileHeight(0, 0)).toBe(0);
        expect(map.getTileHeight(1, 0)).toBe(1.5);
        expect(map.getTileHeight(0, 1)).toBe(2);
        // a hole reports -1 and never validates, whatever the bits underneath say
        expect(map.getTileHeight(1, 1)).toBe(-1);
        expect(map.validateLocation(1, 1, 1, 1, -1, -1, 0, 0, false)).toBe(false);
        // the blocked tile is level with itself but still refuses a non-stackable
        expect(map.validateLocation(0, 1, 1, 1, -1, -1, 0, 0, false)).toBe(false);
        expect(map.validateLocation(0, 1, 1, 1, -1, -1, 0, 0, true)).toBe(true);
    });

    it('reports -1 for an unset map and for reads past the grid', () => {
        const map = new StackingHeightMap();

        expect(map.getTileHeight(0, 0)).toBe(-1);
        expect(map.validateLocation(0, 0, 1, 1, 0, 0, 1, 1, false)).toBe(false);

        map.setMap(2, 2, flat(2));

        expect(map.getTileHeight(0, 5)).toBe(-1);
    });

    it('rejects a footprint that starts or ends off the grid', () => {
        const map = new StackingHeightMap();

        map.setMap(4, 4, flat());

        expect(map.validateLocation(3, 3, 1, 1, -1, -1, 0, 0, false)).toBe(true);
        // 2x2 anchored on the last tile runs one column and one row past the edge
        expect(map.validateLocation(3, 3, 2, 2, -1, -1, 0, 0, false)).toBe(false);
        expect(map.validateLocation(-1, 0, 1, 1, -1, -1, 0, 0, false)).toBe(false);
        expect(map.validateLocation(0, 4, 1, 1, -1, -1, 0, 0, false)).toBe(false);
    });

    it('requires the whole footprint to be level with the anchor tile', () => {
        const heights = flat();

        heights[(1 * 4) + 1] = tile(1);

        const map = new StackingHeightMap();

        map.setMap(4, 4, heights);

        // 2x2 at (0,0) covers the raised tile at (1,1)
        expect(map.validateLocation(0, 0, 2, 2, -1, -1, 0, 0, false)).toBe(false);
        // stackable furni only cares that the tiles exist
        expect(map.validateLocation(0, 0, 2, 2, -1, -1, 0, 0, true)).toBe(true);
        // an explicit height overrides the anchor tile's own level
        expect(map.validateLocation(1, 1, 1, 1, -1, -1, 0, 0, false, 1)).toBe(true);
        expect(map.validateLocation(1, 1, 1, 1, -1, -1, 0, 0, false, 0)).toBe(false);
    });

    it('skips the tiles the object already occupies', () => {
        const heights = flat();

        heights[(0 * 4) + 0] = tile(0, true);

        const map = new StackingHeightMap();

        map.setMap(4, 4, heights);

        // (0,0) is blocked, so only the move that already stands on it survives
        expect(map.validateLocation(0, 0, 2, 1, 2, 2, 1, 1, false)).toBe(false);
        expect(map.validateLocation(0, 0, 2, 1, 0, 0, 1, 1, false)).toBe(true);
    });

    it('clamps a previous footprint that hangs off the grid', () => {
        const map = new StackingHeightMap();

        map.setMap(4, 4, flat());

        // prev anchored off-grid folds back to (0,0) rather than reading past the end
        expect(map.validateLocation(0, 0, 2, 2, -5, -5, 8, 8, false)).toBe(true);
    });

    it('applies sparse updates and drops off-grid ones', () => {
        const map = new StackingHeightMap();

        map.setMap(4, 4, flat());

        map.applyUpdates([
            { x: 1, y: 1, height: tile(2) },
            { x: 2, y: 2, height: HOLE },
            { x: 9, y: 0, height: tile(7) },
            { x: 0, y: -1, height: tile(7) },
        ]);

        expect(map.getTileHeight(1, 1)).toBe(2);
        expect(map.getTileHeight(2, 2)).toBe(-1);
        expect(map.validateLocation(2, 2, 1, 1, -1, -1, 0, 0, true)).toBe(false);
        // x=9 would have wrapped onto (1,2) and y=-1 past the start; neither landed
        expect(map.getTileHeight(1, 2)).toBe(0);
        expect(map.getTileHeight(0, 0)).toBe(0);
    });

    it('tolerates the 1/256 quantization of the wire', () => {
        const map = new StackingHeightMap();

        // one 1/256 step apart: within tolerance. two steps: not.
        map.setMap(3, 1, [0, 1, 3]);

        expect(map.validateLocation(0, 0, 2, 1, -1, -1, 0, 0, false)).toBe(true);
        expect(map.validateLocation(0, 0, 3, 1, -1, -1, 0, 0, false)).toBe(false);
    });
});
