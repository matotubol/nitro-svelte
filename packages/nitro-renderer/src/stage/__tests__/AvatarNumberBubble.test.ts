import { RoomGeometryScaleType, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import { expect, it, vi } from 'vitest';

import { GetAssetManager } from '../../assets/GetAssetManager';
import { NumberBubbleAddition } from '../../room/object/visualization/avatar/additions/NumberBubbleAddition';
import { RoomObjectSprite } from '../../room/object/visualization/RoomObjectSprite';
import {
    FakeAvatarImage,
    makeAvatarHarness,
    makeAvatarTexture,
} from './AvatarVisualizationHarness';

it('replaces a game number on the avatar before the first bubble expires', () => {
    const harness = makeAvatarHarness();
    const image = new FakeAvatarImage();
    image.texture = makeAvatarTexture();
    harness.data.factory = () => image;
    const three = makeAvatarTexture();
    const two = makeAvatarTexture();
    using numbers = vi
        .spyOn(GetAssetManager(), 'getTexture')
        .mockImplementation(name => {
            if (name === 'avatar_addition_number_3') return three;
            if (name === 'avatar_addition_number_2') return two;
        });

    const show = (value: number) => {
        harness.values.set(RoomObjectVariableEnum.FigureNumberValue, value);
        harness.bumpModel();
        harness.tick();

        return harness.visualization.sprites.map(sprite => sprite.texture);
    };

    expect(show(3)).toContain(three);
    expect(show(2)).toContain(two);
    expect(show(0)).not.toContain(two);
    expect(numbers).toHaveBeenCalledWith('avatar_addition_number_2');
});

it('uses the stock number at half zoom when the atlas has no small variant', () => {
    const harness = makeAvatarHarness();
    const asset = makeAvatarTexture();
    using textures = vi
        .spyOn(GetAssetManager(), 'getTexture')
        .mockImplementation(name =>
            name === 'avatar_addition_number_3' ? asset : undefined,
        );
    const bubble = new NumberBubbleAddition(4, 3, harness.visualization);
    const sprite = new RoomObjectSprite();
    bubble.update(sprite, RoomGeometryScaleType.ZoomedOut);

    expect(textures).toHaveBeenCalledWith('avatar_addition_number_3_small');
    expect(sprite.visible).toBe(true);
    expect(sprite.texture).toBe(asset);
});
