import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { PlaneKind } from '../../room/object/PlaneKind';
import { buildPlaneParserGolden, driveModel, dumpParser } from './planeParserCorpus';

// frozen output of the pre-rewrite RoomPlaneParser over the full corpus
const goldenRaw = readFileSync(
    fileURLToPath(new URL('./fixtures/plane-parser.golden.json', import.meta.url)),
    'utf8',
);

describe('RoomPlaneParser', () => {
    it('reproduces the frozen golden corpus byte-for-byte', () => {
        expect(JSON.stringify(buildPlaneParserGolden())).toBe(goldenRaw);
    });

    it('emits only axis-aligned plane sides with unit secondary normals', () => {
        // only the fields this assertion reads are declared; the golden corpus is
        // pinned byte-for-byte by the test above
        type GoldenPlane = {
            leftSide: number[];
            rightSide: number[];
            secondaryNormals: number[][];
        };
        type GoldenScenario = {
            planes: GoldenPlane[];
            withHighlight: { planes: GoldenPlane[] };
        };

        const golden = JSON.parse(goldenRaw) as {
            scenarios: Record<string, GoldenScenario>;
        };

        for (const [name, scenario] of Object.entries(golden.scenarios)) {
            const planes =
                name === 'highlight' ? scenario.withHighlight.planes : scenario.planes;

            for (const plane of planes) {
                for (const side of [plane.leftSide, plane.rightSide]) {
                    const nonZero = side.filter(v => v !== 0);

                    expect(
                        nonZero.length,
                        `${name}: side ${JSON.stringify(side)}`,
                    ).toBe(1);
                }

                for (const normal of plane.secondaryNormals) {
                    const [x, y, z] = normal;

                    expect(
                        Math.abs(Math.hypot(x, y, z) - 1),
                        `${name}: secondary normal`,
                    ).toBeLessThan(1e-9);
                }
            }
        }
    });

    it('appends a 1x1 door floor plane for recessed-door models', () => {
        const cases: [string[], number, number][] = [
            [['xxxxxx', 'xx0000', 'x00000', 'xx0000', 'xxxxxx'], 1.5, 2.5],
            [
                ['xxxx', 'x000', '0000', 'x000', 'x000', 'x000', 'x000', 'xxxx'],
                0.5,
                2.5,
            ],
        ];

        for (const [rows, doorX, doorY] of cases) {
            const parser = driveModel(rows);
            const last = dumpParser(parser).planes.at(-1)!;

            expect(last.type).toBe(PlaneKind.FLOOR);
            expect(last.loc).toEqual([doorX, doorY, 0]);
            expect(last.leftSide).toEqual([-1, 0, 0]);
            expect(last.rightSide).toEqual([0, -1, 0]);
        }
    });

    it('restores plane count after clearing a highlight area', () => {
        const parser = driveModel([
            'xxxxxxxx',
            'x0000xxx',
            'x0000xxx',
            'x0000000',
            'x0000000',
            'xxxxxxxx',
        ]);
        const before = parser.planeCount;

        parser.initializeHighlightArea(1, 1, 2, 2);

        const added = parser.planeCount - before;

        expect(added).toBeGreaterThan(0);

        // highlight planes are the appended tail and nothing else
        for (let id = 0; id < parser.planeCount; id++) {
            expect(parser.isPlaneTemporaryHighlighter(id)).toBe(id >= before);
        }

        expect(parser.clearHighlightArea()).toBe(added);
        expect(parser.planeCount).toBe(before);
    });
});
