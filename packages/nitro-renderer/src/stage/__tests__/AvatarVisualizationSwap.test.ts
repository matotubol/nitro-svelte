import {
    AvatarGenderType,
    AvatarScaleType,
    RoomGeometryScaleType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import { describe, expect, it, vi } from 'vitest';

import { GetAvatarRenderManager } from '../../avatar/GetAvatarRenderManager';
import { AvatarVisualizationData } from '../../room/object/visualization/avatar/AvatarVisualizationData';
import {
    FakeAvatarImage,
    HARNESS_FIGURE as FIGURE,
    makeAvatarHarness as makeHarness,
    makeAvatarTexture as makeTexture,
} from './AvatarVisualizationHarness';

// The invariant under test: the avatar sprite's texture only ever advances —
// nothing → placeholder → real — and the image behind the on-screen texture is
// disposed only after its replacement's first successful compose (or with the
// visualization). A regression here is the room-entry double blink.

describe('AvatarVisualization atomic texture swap', () => {
    it('uses the gray silhouette while blocked and restores the latest server outfit on unblock', () => {
        const harness = makeHarness();
        const manager = GetAvatarRenderManager();
        const real = new FakeAvatarImage();
        real.texture = makeTexture();
        const ghost = new FakeAvatarImage();
        ghost.placeholder = true;
        ghost.texture = makeTexture();
        const restored = new FakeAvatarImage();
        restored.texture = makeTexture();
        using normal = vi
            .spyOn(manager, 'createAvatarImage')
            .mockReturnValueOnce(real)
            .mockReturnValue(restored);
        using silhouette = vi
            .spyOn(manager, 'createPlaceholderImage')
            .mockReturnValue(ghost);
        harness.visualization.initialize(new AvatarVisualizationData());

        harness.values.set(RoomObjectVariableEnum.FigureIsTyping, 1);
        harness.tick();
        expect(harness.visualization.totalSprites).toBe(3);
        harness.values.set(RoomObjectVariableEnum.Blocked, 1);
        harness.bumpModel();
        harness.tick();
        expect(silhouette).toHaveBeenCalledWith(AvatarScaleType.Large);
        expect(harness.visualization.totalSprites).toBe(2);
        expect(harness.avatarSprite()).toMatchObject({
            color: 0x666666,
            alpha: 150,
            texture: ghost.texture,
        });
        expect(real.disposed).toBe(true);

        harness.values.set(RoomObjectVariableEnum.Figure, 'hd-200-2');
        harness.values.set(RoomObjectVariableEnum.Gender, AvatarGenderType.Female);
        harness.bumpModel();
        harness.tick();
        expect(normal).toHaveBeenCalledTimes(1);
        expect(silhouette).toHaveBeenCalledTimes(1);
        harness.values.set(RoomObjectVariableEnum.Blocked, 0);
        harness.bumpModel();
        harness.tick();
        expect(normal).toHaveBeenLastCalledWith(
            'hd-200-2',
            AvatarScaleType.Large,
            AvatarGenderType.Female,
            harness.visualization,
            harness.visualization,
        );
        expect(harness.avatarSprite()).toMatchObject({
            color: 0xffffff,
            alpha: 255,
            texture: restored.texture,
        });
        expect(ghost.disposed).toBe(true);
        expect(harness.visualization.totalSprites).toBe(3);

        new AvatarVisualizationData().createAvatarImage(
            'hd-200-2',
            RoomGeometryScaleType.AvatarSizeNormal,
            AvatarGenderType.Female,
            harness.visualization,
            undefined,
            true,
        );
        expect(silhouette).toHaveBeenLastCalledWith(AvatarScaleType.LargeScaledSmall);
        harness.visualization.dispose();
    });
    it('presents a composed image and keeps placeholder alpha only while placeholding', () => {
        const harness = makeHarness();
        const ghost = new FakeAvatarImage();

        ghost.placeholder = true;
        ghost.texture = makeTexture();

        harness.data.factory = () => ghost;
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(ghost.texture);
        expect(harness.avatarSprite().alpha).toBe(150);

        const real = new FakeAvatarImage();

        real.texture = makeTexture();
        harness.data.factory = () => real;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(real.texture);
        expect(harness.avatarSprite().alpha).toBe(255);
        expect(ghost.disposed).toBe(true);
        expect(real.disposed).toBe(false);
    });

    it('keeps the previous texture on screen while the replacement cannot compose yet', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(first.texture);

        const pending = new FakeAvatarImage();

        harness.data.factory = () => pending;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        // replacement created but not composable: the old frame must stay up and
        // the old image must stay alive — this was the Texture.EMPTY blink
        expect(harness.avatarSprite().texture).toBe(first.texture);
        expect(first.disposed).toBe(false);

        pending.texture = makeTexture();

        // the retry pressure re-opens the frame gate without any model change
        harness.tick();
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(pending.texture);
        expect(first.disposed).toBe(true);
    });

    it('retries composing every few ticks for as long as the swap stays pending', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        const pending = new FakeAvatarImage();

        harness.data.factory = () => pending;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        for (let i = 0; i < 6; i++) harness.tick();

        expect(harness.avatarSprite().texture).toBe(first.texture);

        pending.texture = makeTexture();

        harness.tick();
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(pending.texture);
    });

    it('dispose during a pending swap releases both the retired and the pending image', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        const pending = new FakeAvatarImage();

        harness.data.factory = () => pending;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        harness.visualization.dispose();

        expect(first.disposed).toBe(true);
        expect(pending.disposed).toBe(true);
    });

    it('a gender change rebuilds the image without blanking the sprite', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        const rebuilt = new FakeAvatarImage();

        rebuilt.texture = makeTexture();
        harness.data.factory = () => rebuilt;
        harness.values.set(RoomObjectVariableEnum.Gender, AvatarGenderType.Female);
        harness.bumpModel();
        harness.tick();

        expect(harness.data.created.length).toBe(2);
        expect(harness.avatarSprite().texture).toBe(rebuilt.texture);
        expect(first.disposed).toBe(true);
    });

    it('addition sprites do not accumulate across action passes', () => {
        const harness = makeHarness();
        const image = new FakeAvatarImage();

        image.texture = makeTexture();
        harness.data.factory = () => image;
        harness.values.set(RoomObjectVariableEnum.FigureNumberValue, 3);
        harness.tick();

        const total = harness.visualization.totalSprites;

        expect(total).toBe(3);

        for (let i = 0; i < 3; i++) {
            harness.bumpModel();
            harness.tick();
        }

        expect(harness.visualization.totalSprites).toBe(total);
    });
});
