import {
    AvatarFigurePartType as Part,
    type IFigurePart,
    type IFigurePartSet,
    type IStructureData,
} from '@nitrodevco/nitro-api';
import type { Sprite } from 'pixi.js';
import { Texture, TextureSource } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GraphicAsset } from '../../assets/GraphicAsset';
import { AvatarPartImageView } from '../../avatar/AvatarPartImageView';
import { GetAvatarRenderManager } from '../../avatar/GetAvatarRenderManager';
import {
    GetAvatarRasterHost,
    SetAvatarRasterHost,
} from '../../avatar/host/GetAvatarRasterHost';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

const previousHost = GetAvatarRasterHost();

afterEach(() => {
    vi.restoreAllMocks();
    SetAvatarRasterHost(previousHost);
});

describe('MISC/PET editor thumbnails', () => {
    it.each([
        [Part.Misc, Part.MiscLeft, Part.MiscRight],
        [Part.Pet, Part.PetLeft, Part.PetRight],
    ])(
        'composes all %s layers in AS3 order at their authored offsets',
        async (type, left, right) => {
            const manager = GetAvatarRenderManager();
            const host = new FakeAvatarRasterHost();
            const layerTypes = [left, type, right];
            const assets = layerTypes.map((partType, index) =>
                GraphicAsset.createAsset(
                    `h_std_${partType}_1_6_0`,
                    '',
                    new Texture({
                        source: new TextureSource({ width: 10, height: 20 }),
                    }),
                    -20 + index * 10,
                    -30 + index * 5,
                ),);

            SetAvatarRasterHost(host);
            vi.spyOn(manager, 'isFigureContainerReady').mockReturnValue(true);
            vi.spyOn(manager, 'getAssetByName').mockImplementation(name =>
                assets.find(asset => asset.name === name),);
            vi.spyOn(manager, 'structureData', 'get').mockReturnValue({
                getSetType: () => undefined,
            } as unknown as IStructureData);

            const partSet = {
                id: 1,
                type,
                // Figure data order must not determine the compositing order.
                parts: [right, type, left].map(
                    partType =>
                        ({
                            id: 1,
                            type: partType,
                            index: 0,
                            colorLayerIndex: 0,
                        }) as IFigurePart,
                ),
            } as IFigurePartSet;

            // Readback failure also exercises ownership after the frame was composed.
            await expect(AvatarPartImageView.renderImage(partSet, [])).rejects.toThrow(
                'not used',
            );

            const sprites = host.reclaimed[0].children as Sprite[];

            expect(sprites.map(sprite => sprite.texture)).toEqual(
                assets.map(asset => asset.texture),
            );
            expect(sprites.map(sprite => [sprite.x, sprite.y])).toEqual([
                [0, 0],
                [10, 5],
                [20, 10],
            ]);
            expect(host.renderTargets[0]).toMatchObject({ width: 30, height: 30 });
            expect(host.leasesLive).toBe(0);
            expect(host.frameLeases).toBe(0);
            host.flushReclaim();
        },
    );
});
