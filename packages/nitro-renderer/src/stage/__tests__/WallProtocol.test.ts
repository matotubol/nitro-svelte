import { describe, expect, it } from 'vitest';

import { WallProtocol } from '../coords/WallProtocol';
import golden from './fixtures/wall-geometry.golden.json';

// frozen legacy LegacyWallGeometry outputs (dumped before its deletion)
const HEIGHTS = golden.heights;

const initProtocol = (): WallProtocol => {
    const protocol = new WallProtocol();

    protocol.scale = 64;
    protocol.initialize(5, 4, 0);

    for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 5; x++) protocol.setHeight(x, y, HEIGHTS[y][x]);
    }

    return protocol;
};

describe('WallProtocol', () => {
    it('round-trips wall strings incl. negative and multi-digit coords', () => {
        const cases: [number, number, number, number, string][] = [
            [3, 7, 15, 32, 'l'],
            [-3, 12, 25, -8, 'r'],
            [-25, -14, -31, -128, 'l'],
            [123, 456, 64, 999, 'r'],
            [0, 0, 0, 0, 'l'],
        ];

        for (const [wallX, wallY, localX, localY, direction] of cases) {
            const serialized = WallProtocol.serialize(
                wallX,
                wallY,
                localX,
                localY,
                direction,
            );
            const parsed = WallProtocol.parse(serialized);

            expect(parsed).toEqual({ wallX, wallY, localX, localY, direction });
        }
    });

    it('parses the legacy wire format identically to the frozen LegacyWallGeometry fixtures', () => {
        for (const frozen of golden.parse) {
            const actual = WallProtocol.parse(frozen.input);

            expect(actual.wallX, `${frozen.input} wallX`).toBe(frozen.width);
            expect(actual.wallY, `${frozen.input} wallY`).toBe(frozen.height);
            expect(actual.localX, `${frozen.input} localX`).toBe(frozen.localX);
            expect(actual.localY, `${frozen.input} localY`).toBe(frozen.localY);
            expect(actual.direction, `${frozen.input} direction`).toBe(
                frozen.direction,
            );
        }
    });

    it('resolves wall positions identically to the frozen LegacyWallGeometry.getLocation fixtures', () => {
        const protocol = initProtocol();

        // includes (0,0) cases that trigger the edge-scan anchor path
        for (const frozen of golden.resolve) {
            const [wallX, wallY, localX, localY, direction] = frozen.args as [
                number,
                number,
                number,
                number,
                string,
            ];
            const actual = protocol.resolvePosition(
                wallX,
                wallY,
                localX,
                localY,
                direction,
            );

            expect(actual.x).toBe(frozen.x);
            expect(actual.y).toBe(frozen.y);
            expect(actual.z).toBe(frozen.z);
        }
    });

    it('serializes world positions identically to the frozen getOldLocationString fixtures', () => {
        const protocol = initProtocol();

        for (const frozen of golden.serialize) {
            const [x, y, z, angle] = frozen.args as [number, number, number, number];

            expect(protocol.serializeLocation(x, y, z, angle)).toBe(frozen.out);
        }
    });

    it('mirrors frozen floor altitude and room-tile checks', () => {
        const protocol = initProtocol();

        for (let y = -1; y <= 4; y++) {
            for (let x = -1; x <= 5; x++) {
                expect(protocol.getFloorAltitude(x, y), `altitude(${x},${y})`).toBe(
                    golden.floorAltitude[y + 1][x + 1],
                );

                const frozenTile = golden.isRoomTile[y + 1][x + 1];

                if (frozenTile !== null) {
                    expect(protocol.isRoomTile(x, y), `isRoomTile(${x},${y})`).toBe(
                        frozenTile,
                    );
                }
            }
        }
    });
});
