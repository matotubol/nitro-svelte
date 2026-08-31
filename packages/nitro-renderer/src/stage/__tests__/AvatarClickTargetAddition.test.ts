import { RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import { RenderTexture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TextureUtils } from '../../utils/TextureUtils';
import {
    FakeAvatarImage,
    makeAvatarHarness,
    makeAvatarTexture,
} from './AvatarVisualizationHarness';

// Regression pin for the removeAddition destroy-order fix: GameClickTargetAddition
// owns a RenderTexture that its update() assigns to the addition's sprite record.
// The buggy removeAddition disposed the addition (destroying that texture) while
// the record still displayed it — the destroy-while-displayed window H2 hunts.
// The fix points the record at Texture.EMPTY before dispose runs.

const makeGameHarness = () => {
    const harness = makeAvatarHarness();
    const image = new FakeAvatarImage();

    image.texture = makeAvatarTexture();
    harness.data.factory = () => image;

    return harness;
};

describe('AvatarVisualization game click target addition', () => {
    afterEach(() => vi.restoreAllMocks());

    it('clears the addition sprite before its render target is destroyed', () => {
        const harness = makeGameHarness();

        harness.values.set(RoomObjectVariableEnum.FigureIsPlayingGame, 1);
        harness.tick();

        const sprites = harness.visualization.sprites;
        // the addition's own click-target quad is the one RenderTexture in the tree:
        // the composed avatar frame beside it is a plain Texture (an AtlasArena slot in
        // production, a plain Texture from the harness), so `'source' in texture` no
        // longer separates them — it matched only while the harness handed out an
        // object literal that was neither
        const asset = sprites
            .map(sprite => sprite.texture)
            .find(texture => texture instanceof RenderTexture);

        expect(asset).toBeDefined();
        expect(asset?.destroyed).toBe(false);

        // order pin: at destroy time no sprite record may still reference the RT
        const displayedAtDeath: boolean[] = [];
        const original = TextureUtils.destroyTexture.bind(TextureUtils);

        vi.spyOn(TextureUtils, 'destroyTexture').mockImplementation(texture => {
            if (texture === asset)
                displayedAtDeath.push(
                    harness.visualization.sprites.some(
                        sprite => sprite.texture === asset,
                    ),
                );

            original(texture);
        });

        harness.values.set(RoomObjectVariableEnum.FigureIsPlayingGame, 0);
        harness.bumpModel();
        harness.tick();

        expect(displayedAtDeath).toEqual([false]);
        expect(asset?.destroyed).toBe(true);
        expect(
            harness.visualization.sprites.some(sprite => sprite.texture === asset),
        ).toBe(false);
    });
});
