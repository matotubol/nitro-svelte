import type { IAdvancedMap } from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import { RenderTexture as PixiRenderTexture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { FurnitureAnimatedVisualization } from '../../room/object/visualization/furniture/FurnitureAnimatedVisualization';
import { FurnitureParticleSystem } from '../../room/object/visualization/furniture/FurnitureParticleSystem';
import { FurnitureParticleSystemEmitter } from '../../room/object/visualization/furniture/FurnitureParticleSystemEmitter';
import { TextureUtils } from '../../utils/TextureUtils';

// Regression pin for the copyStateFrom destroy-order fix: the OLD render target
// must leave the room sprite record BEFORE it is destroyed. The buggy order ran
// setAnimation first — updateCanvas kept the same-size texture and re-assigned it
// to the sprite — then destroyed it while displayed (bind-group warn + blank
// sprite). The fix empties the slot first, so setAnimation mints a fresh target
// and only then is the captured old texture destroyed.

type ParticleSystemInternals = {
    _canvasId: number;
    _canvasTexture: Texture | undefined;
    _emitters: IAdvancedMap<number, FurnitureParticleSystemEmitter>;
};

const makeRecord = () => ({
    texture: undefined as Texture | undefined,
    width: 10,
    height: 10,
    offsetX: 0,
    offsetY: 0,
});

const makeSystem = (record: ReturnType<typeof makeRecord>) => {
    const visualization = {
        getSprite: (id: number) => (id === 0 ? record : undefined),
        updateSpriteCounter: 0,
    } as unknown as FurnitureAnimatedVisualization;

    return new FurnitureParticleSystem(visualization);
};

describe('FurnitureParticleSystem.copyStateFrom', () => {
    afterEach(() => vi.restoreAllMocks());

    it('replaces the displayed canvas texture before destroying the old one', () => {
        const record = makeRecord();
        const system = makeSystem(record);
        const internals = system as unknown as ParticleSystemInternals;

        internals._canvasId = 0;
        internals._emitters.add(0, new FurnitureParticleSystemEmitter('burst', 0));

        const old = PixiRenderTexture.create({ width: 10, height: 10 });

        internals._canvasTexture = old;
        record.texture = old; // the sprite record currently displays the old RT

        // order pin: at destroy time the record must no longer reference the RT
        const displayedAtDeath: boolean[] = [];
        const original = TextureUtils.destroyTexture.bind(TextureUtils);

        vi.spyOn(TextureUtils, 'destroyTexture').mockImplementation(texture => {
            if (texture === old) displayedAtDeath.push(record.texture === old);

            original(texture);
        });

        const donor = makeSystem(makeRecord());

        system.copyStateFrom(donor);

        expect(displayedAtDeath).toEqual([false]);
        expect(old.destroyed).toBe(true);
        // the sprite record points at a fresh, live render target
        expect(record.texture).toBeDefined();
        expect(record.texture).not.toBe(old);
        expect(record.texture?.destroyed).toBe(false);
        expect(internals._canvasTexture).toBe(record.texture);
    });

    it('tolerates a copy with no canvas texture assigned yet', () => {
        const record = makeRecord();
        const system = makeSystem(record);
        const donor = makeSystem(makeRecord());

        expect(() => system.copyStateFrom(donor)).not.toThrow();
    });
});
