import { describe, expect, it } from 'vitest';

import { objectDepthKey, spriteDepthKey } from '../scene/DepthKey';

// the RoomSpriteCanvas.renderObject packing, verbatim
const legacyObjectZ = (z: number, x: number): number => {
    if (x > 0) z = z + x * 1.2e-7;
    else z = z + -x * 1.2e-7;

    return z;
};

const legacySpriteZ = (z: number, relativeDepth: number, count: number): number => z + relativeDepth + 3.7e-11 * count;

// deterministic pseudo-random stream so failures reproduce
const makeRandom = (seed: number) => (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;

    return seed / 0x7fffffff;
};

describe('DepthKey', () => {
    it('object key is bit-identical to the legacy tie-break for both x signs', () => {
        const cases: [number, number][] = [
            [0, 0],
            [12.25, 380],
            [12.25, -380],
            [-3.5, 0.0001],
            [1000.5, -0.0001],
            [1e6, 123456.789],
        ];

        for (const [z, x] of cases) {
            expect(Object.is(objectDepthKey(z, x), legacyObjectZ(z, x))).toBe(true);
        }
    });

    it('sprite key is bit-identical to the legacy per-sprite packing', () => {
        const random = makeRandom(1337);

        for (let i = 0; i < 500; i++) {
            const z = (random() - 0.5) * 4000;
            const x = (random() - 0.5) * 2000;
            const relativeDepth = (random() - 0.5) * 2;
            const count = Math.floor(random() * 3000);

            const objectKey = objectDepthKey(z, x);
            const legacy = legacySpriteZ(legacyObjectZ(z, x), relativeDepth, count);

            expect(Object.is(spriteDepthKey(objectKey, relativeDepth, count), legacy)).toBe(true);
        }
    });

    it('sorting generated sprite sets by key reproduces the legacy sort order exactly', () => {
        const random = makeRandom(9001);

        // clustered depths force the tiny tie-break terms to decide the order
        type Entry = { id: number; legacyZ: number; key: number };

        const entries: Entry[] = [];

        let count = 0;

        for (let object = 0; object < 40; object++) {
            const z = Math.floor(random() * 5) + (random() < 0.5 ? 0 : 0.5);
            const x = (random() - 0.5) * 600;
            const objectKey = objectDepthKey(z, x);
            const spriteCount = 1 + Math.floor(random() * 6);

            for (let sprite = 0; sprite < spriteCount; sprite++) {
                const relativeDepth = (random() < 0.3) ? 0 : ((random() - 0.5) * 0.01);

                entries.push({
                    id: entries.length,
                    legacyZ: legacySpriteZ(legacyObjectZ(z, x), relativeDepth, count),
                    key: spriteDepthKey(objectKey, relativeDepth, count),
                });

                count++;
            }
        }

        // legacy: descending z, stable; stage: ascending zIndex (-key), stable
        const legacyOrder = [...entries].sort((a, b) => b.legacyZ - a.legacyZ).map(entry => entry.id);
        const stageOrder = [...entries].sort((a, b) => (-a.key) - (-b.key)).map(entry => entry.id);

        expect(stageOrder).toEqual(legacyOrder);
    });
});
