import { describe, expect, it } from 'vitest';

import { computeFloorRaster } from '../scene/PlaneRasterizer';

// scale-64 raster: 32 px per world tile, 32 px tile texture
const PPU = 32;
const TEX = 32;

// RoomStage's floor offset derivation for a plane whose min corner sits at world m:
// the full world anchor, wrapped by the texture period at raster time
const offsetFor = (m: number): number => -(m + 0.5);

describe('computeFloorRaster', () => {
    it('rasters quarter-tile stair strips at true resolution', () => {
        const raster = computeFloorRaster(3, 0.25, 0, 0, PPU, TEX, TEX);

        expect(raster.width).toBe(96);
        expect(raster.height).toBe(8);
    });

    it('anchors the tile pattern to the world grid across corner alignments', () => {
        // pattern phase a world point sees: (localPx - tileX) ≡ worldPx - (m*ppu + tileX);
        // continuity across planes requires (m*ppu + tileX) mod TEX to be constant
        const phases = [2, 2.25, 2.5, 2.75, 3, 7.25].map(m => {
            const { tileX } = computeFloorRaster(1, 1, offsetFor(m), 0, PPU, TEX, TEX);

            return (((m * PPU + tileX) % TEX) + TEX) % TEX;
        });

        for (const phase of phases) expect(phase).toBe(phases[0]);
    });

    it('keeps tile parity for textures whose pattern spans two tiles', () => {
        // a 64px texture at 16px/tile spans 4 tiles; the fractional-only legacy offset
        // collapsed this to a 1-tile cycle and strips lost every off-parity grid line
        const phases = [0, 1, 2, 3, 1.25, 2.75].map(m => {
            const { tileX } = computeFloorRaster(1, 1, offsetFor(m), 0, 16, TEX, TEX);

            return (((m * 16 + tileX) % TEX) + TEX) % TEX;
        });

        for (const phase of phases) expect(phase).toBe(phases[0]);
    });

    it('keeps the legacy half-tile anchor on integer-aligned planes', () => {
        const { tileX, tileY } = computeFloorRaster(
            5,
            3,
            offsetFor(2),
            offsetFor(4),
            PPU,
            TEX,
            TEX,
        );

        expect(tileX).toBe(16);
        expect(tileY).toBe(16);
    });

    it('degenerate texture sizes yield zero tiling instead of hanging or NaN', () => {
        const raster = computeFloorRaster(1, 1, -0.5, -0.5, PPU, 0, 0);

        expect(raster.tileX).toBe(0);
        expect(raster.tileY).toBe(0);
    });
});
