import { Vector3d } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { IsoProjection } from '../coords/IsoProjection';
import golden from './fixtures/room-geometry.golden.json';

// frozen legacy RoomGeometry outputs (dumped before its deletion); "NaN"/"Infinity" strings decode non-finite values
const dec = (value: number | string): number => (typeof value === 'number' ? value : Number(value));

// exact-value compare that still passes -0 === 0 and NaN === NaN
const expectSame = (actual: number, expected: number, label: string): void => {
    const same = (actual === expected) || (Number.isNaN(actual) && Number.isNaN(expected));

    if (!same) expect.fail(`${label}: ${actual} !== ${expected}`);
};

type Config = {
    name: string;
    direction: { x: number; y: number; z: number };
    location: { x: number; y: number; z: number };
    depth?: { x: number; y: number; z: number };
    zScale?: number;
};

// raster + scene setups used by planes, plus a rotZ!=0 case to cover that branch
const CONFIGS: Config[] = [
    { name: 'raster', direction: { x: 45, y: 30, z: 0 }, location: { x: -10, y: 0, z: 0 } },
    { name: 'scene', direction: { x: -135, y: 30, z: 0 }, location: { x: 11, y: 11, z: 5 }, depth: { x: -135, y: 0.5, z: 0 }, zScale: 1 },
    { name: 'rotZ', direction: { x: 90, y: 45, z: 10 }, location: { x: 0, y: 0, z: 0 } },
];

const SCALES = [32, 64];
const COORDS = [-8, -1, -0.5, 0, 0.5, 1, 3.25, 7, 12];

const buildIso = (config: Config, scale: number): IsoProjection => {
    const iso = new IsoProjection(scale, config.direction, config.location, config.depth);

    if (config.zScale !== undefined) iso.zScale = config.zScale;

    return iso;
};

describe('IsoProjection vs frozen legacy RoomGeometry fixtures', () => {
    it('matches getScreenPosition/getScreenPoint/getCoordinatePosition exactly across the fixture grid', () => {
        const out = { x: 0, y: 0, z: 0 };
        const point = { x: 0, y: 0 };

        let fixtures = 0;

        for (const config of CONFIGS) {
            for (const scale of SCALES) {
                const iso = buildIso(config, scale);
                const values = (golden.grid as Record<string, (number | string)[]>)[`${config.name}@${scale}`];

                expect(values, `missing grid fixture ${config.name}@${scale}`).toBeDefined();

                let cursor = 0;

                for (const x of COORDS) {
                    for (const y of COORDS) {
                        for (const z of COORDS) {
                            const label = `${config.name}@${scale} (${x},${y},${z})`;

                            iso.getScreenPosition(x, y, z, out);
                            expectSame(out.x, dec(values[cursor++]), `${label} pos.x`);
                            expectSame(out.y, dec(values[cursor++]), `${label} pos.y`);
                            expectSame(out.z, dec(values[cursor++]), `${label} pos.z`);

                            iso.getScreenPoint(x, y, z, point);
                            expectSame(point.x, dec(values[cursor++]), `${label} point.x`);
                            expectSame(point.y, dec(values[cursor++]), `${label} point.y`);

                            iso.getCoordinatePosition(x, y, z, out);
                            expectSame(out.x, dec(values[cursor++]), `${label} coord.x`);
                            expectSame(out.y, dec(values[cursor++]), `${label} coord.y`);
                            expectSame(out.z, dec(values[cursor++]), `${label} coord.z`);

                            fixtures++;
                        }
                    }
                }

                expect(cursor).toBe(values.length);
            }
        }

        // 3 configs x 2 scales x 9^3 grid points
        expect(fixtures).toBe(4374);
    });

    it('matches displacement handling (door depth push)', () => {
        const out = { x: 0, y: 0, z: 0 };

        for (const scale of SCALES) {
            const iso = buildIso(CONFIGS[1], scale);
            const values = (golden.displacement as Record<string, (number | string)[]>)[String(scale)];

            iso.setDisplacement(3.5, 4, 0, -2000, 0, 0);

            let cursor = 0;

            // displaced tile, its rounding neighbors, and an untouched tile
            for (const [x, y, z] of [[3.5, 4, 0], [4, 4, 0], [3.4, 4.2, 0.3], [7, 1, 0]]) {
                iso.getScreenPosition(x, y, z, out);
                expectSame(out.x, dec(values[cursor++]), `disp@${scale} (${x},${y},${z}).x`);
                expectSame(out.y, dec(values[cursor++]), `disp@${scale} (${x},${y},${z}).y`);
                expectSame(out.z, dec(values[cursor++]), `disp@${scale} (${x},${y},${z}).z`);
            }

            expect(cursor).toBe(values.length);
        }
    });

    it('matches directionAxis culling cosAngle', () => {
        const normals = [
            new Vector3d(-1, 0, 0), new Vector3d(0, -1, 0), new Vector3d(0, 0, 1),
            new Vector3d(1, 0, 0), new Vector3d(0, 1, 0), new Vector3d(0.5, 0.5, 0.7071),
        ];

        for (const config of CONFIGS) {
            const iso = buildIso(config, 64);
            const values = (golden.cosAngle as Record<string, (number | string)[]>)[config.name];

            normals.forEach((normal, index) => {
                const actual = iso.cosAngleWithDirectionAxis(normal.x, normal.y, normal.z, normal.length);

                expectSame(actual, dec(values[index]), `${config.name} cosAngle(${normal.x},${normal.y},${normal.z})`);
            });
        }
    });
});

// legacy RoomGeometry bakes z_scale = 1 (times the sqrt(.5)/sqrt(.75) internal factor)
// into EVERY geometry at construction: one world z unit is exactly half a tile on
// screen, and — critically — the raster and scene projections share that density, so
// wall rasters map 1:1 onto their quads and bitmap masks (door/window holes) render
// at their authored pixel size.
describe('rasterProjection z density', () => {
    const zDensity = (iso: IsoProjection): number => {
        const a = { x: 0, y: 0, z: 0 };
        const b = { x: 0, y: 0, z: 0 };

        iso.getScreenPosition(0, 0, 0, a);
        iso.getScreenPosition(0, 0, 1, b);

        return Math.abs(a.y - b.y);
    };

    it('is exactly half a tile, matching the scene projection', () => {
        const raster = IsoProjection.rasterProjection(64);
        const scene = IsoProjection.createSceneProjection(64);

        expect(zDensity(raster)).toBeCloseTo(32, 9);
        expect(zDensity(raster)).toBeCloseTo(zDensity(scene), 9);
    });
});
