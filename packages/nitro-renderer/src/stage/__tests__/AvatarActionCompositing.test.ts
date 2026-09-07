import {
    AvatarActionStateType as Action,
    AvatarBodyPartType as Body,
    AvatarFigurePartType as Part,
    AvatarScaleType,
    AvatarSetType,
} from '@nitrodevco/nitro-api';
import { Texture, TextureSource } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GraphicAsset } from '../../assets/GraphicAsset';
import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImage } from '../../avatar/AvatarImage';
import { GeometryBodyPart } from '../../avatar/geometry/GeometryBodyPart';
import { GeometryItem } from '../../avatar/geometry/GeometryItem';
import { buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

afterEach(() => vi.restoreAllMocks());

describe('AS3 avatar depth and combined actions', () => {
    it('matches the matrix camera-distance calculation, including the near sphere edge', () => {
        // Independent Matrix4x4.getYRotationMatrix/vectorMultiplication transcription.
        for (const angle of [0, 1, 7, 45, 90, 135, 180, 225, 270, 315]) {
            const radians = (angle * Math.PI) / 180;
            const matrix = [
                Math.cos(radians),
                0,
                Math.sin(radians),
                0,
                1,
                0,
                -Math.sin(radians),
                0,
                Math.cos(radians),
            ];
            for (const [x, y, z, radius, camera] of [
                [1, 2, -0.51, 0.5, 10],
                [-1, 0, 0, 0.6, 10],
                [0, 0, 0, 0.062, 10],
                [0, 1, 2, 3, 1],
            ]) {
                const transformedZ = x * matrix[2] + y * matrix[5] + z * matrix[8];
                const expected = Math.min(
                    Math.abs(camera - transformedZ - radius),
                    Math.abs(camera - transformedZ + radius),
                );
                expect(
                    new GeometryItem({
                        id: Part.Chest,
                        nx: 0,
                        ny: 0,
                        nz: -1,
                        double: false,
                        x,
                        y,
                        z,
                        radius,
                    }).depthAtAngle(angle, camera),
                ).toBe(expected);
                expect(
                    new GeometryBodyPart({
                        id: Body.Torso,
                        x,
                        y,
                        z,
                        radius,
                        items: [],
                    }).depthAtAngle(angle, camera),
                ).toBe(expected);
            }
        }
    });

    it.each([0, 1, 2, 3, 4, 5, 6, 7])(
        'keeps a shirtless waving arm independent of walking at direction %i',
        direction => {
            const structure = buildStructure();
            const host = new FakeAvatarRasterHost();
            const assets = new AssetAliasCollection();
            const texture = new Texture({
                source: new TextureSource({ width: 10, height: 20 }),
            });
            const lookup = vi
                .spyOn(assets, 'getAsset')
                .mockImplementation(name =>
                    GraphicAsset.createAsset(name, '', texture, -20, -50),);
            const avatar = new AvatarImage(
                structure,
                assets,
                new AvatarFigureContainer('hd-180-1'),
                AvatarScaleType.Large,
                undefined,
                undefined,
                host,
            );
            avatar.setDirection(AvatarSetType.Full, direction);
            avatar.initActionAppends();
            avatar.appendAction(Action.Posture, Action.Walk);
            avatar.appendAction(Action.Wave);
            avatar.endActionAppends();

            try {
                for (let frame = 0; frame < 4; frame++) {
                    lookup.mockClear();
                    expect(avatar.getImage(AvatarSetType.Full, false)).toBeDefined();
                    const names = lookup.mock.calls.map(([name]) => name);
                    if (frame < 2) {
                        // Waving keeps its authored left-arm sprite even at mirrored angles.
                        expect(names).toContain(`h_wav_lh_1_${direction}_${frame}`);
                    }
                    // No walking/default sprite may replace the waving left arm.
                    expect(
                        names.some(
                            name => /^h_(wlk|std)_lh_1_/.test(name) && direction < 4,
                        ),
                    ).toBe(false);
                    avatar.updateAnimationByFrames(1);
                }
            } finally {
                avatar.dispose();
                host.flushReclaim();
            }
            expect(host.leasesLive).toBe(0);
        },
    );
});
