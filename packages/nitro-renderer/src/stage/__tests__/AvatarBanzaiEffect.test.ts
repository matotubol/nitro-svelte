import {
    AvatarActionStateType as Action,
    AvatarActionType,
    AvatarBodyPartType as Body,
    AvatarScaleType,
    type IAssetAnimation,
    RoomGeometryScaleType as Zoom,
    RoomObjectVariableEnum as Variable,
} from '@nitrodevco/nitro-api';
import { Texture, TextureSource } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GetAssetManager } from '../../assets';
import { GraphicAsset } from '../../assets/GraphicAsset';
import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarImage } from '../../avatar/AvatarImage';
import { GetAvatarRenderManager } from '../../avatar/GetAvatarRenderManager';
import { AvatarVisualizationData } from '../../room/object/visualization/avatar/AvatarVisualizationData';
import { buildStructure } from './avatarResolutionCorpus';
import { makeAvatarHarness, makeAvatarTexture } from './AvatarVisualizationHarness';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

// The six authored frame rows from BBRed (fx.33), shared by the four team colours.
const bodyY = [-22, -10, -22, -30, -32, -30];
const ballY = [4, 16, 4, -4, -6, -4];
const ballFrames = [2, 1, 2, 3, 3, 3];
const bouncer: IAssetAnimation = {
    name: 'fx.33',
    adds: [{ id: 'fx33_1', align: Body.Bottom }],
    sprites: [{ id: 'avatar' }, { id: 'fx33_2', member: 'std_fx33_2_1' }],
    frames: bodyY.map((dy, i) => ({
        fxs: [
            { id: 'avatar', frame: 0, dy },
            { id: 'fx33_1', frame: 0, action: AvatarActionType.Default },
            {
                id: 'fx33_2',
                frame: ballFrames[i],
                action: AvatarActionType.Default,
                dy: ballY[i],
            },
        ],
        bodyparts: [Body.LeftArm, Body.RightArm, Body.Torso].map(id => ({
            id,
            frame: 0,
            action: AvatarActionType.Default,
        })),
    })),
};

afterEach(() => vi.restoreAllMocks());

describe('Banzai bouncer presentation', () => {
    it.each([
        [Zoom.ZoomedIn, Action.Stand],
        [Zoom.ZoomedIn, Action.Walk],
        [Zoom.ZoomedOut, Action.Stand],
        [Zoom.ZoomedOut, Action.Walk],
    ] as const)(
        'keeps the rider and ball on the same six frames at %i during %s',
        (zoom, posture) => {
            const harness = makeAvatarHarness(zoom);
            const factor = zoom / Zoom.ZoomedIn;
            const structure = buildStructure();
            structure.registerAnimations([bouncer]);
            const host = new FakeAvatarRasterHost();
            const avatar = new AvatarImage(
                structure,
                new AssetAliasCollection(),
                undefined,
                zoom === Zoom.ZoomedIn
                    ? AvatarScaleType.Large
                    : AvatarScaleType.LargeScaledSmall,
                undefined,
                undefined,
                host,
            );
            const art = GraphicAsset.createAsset(
                'body',
                '',
                makeAvatarTexture(),
                14,
                -43,
            );
            const frames = [1, 2, 3].map(frame =>
                GraphicAsset.createAsset(
                    `h_std_fx33_2_1_0_${frame}`,
                    '',
                    new Texture({
                        source: new TextureSource({ width: 49, height: 60 }),
                    }),
                    9,
                    -62,
                ),
            );
            const lookup = vi
                .spyOn(GetAssetManager(), 'getAsset')
                .mockImplementation(name =>
                    name.includes('fx33_2')
                        ? frames.find(asset => asset.name === name)
                        : art,
                );
            vi.spyOn(GetAvatarRenderManager(), 'createAvatarImage').mockReturnValue(
                avatar,
            );
            harness.visualization.initialize(new AvatarVisualizationData());
            harness.values.set(Variable.FigureEffect, 33);
            harness.values.set(Variable.FigurePosture, posture);
            harness.values.set(Variable.FigureVerticalOffset, 0);

            try {
                harness.tick();
                for (let sample = 1; sample <= 6; sample++) {
                    const frame = sample % 6;
                    const ball = harness.visualization.getSprite(2)!;
                    const expected = frames[ballFrames[frame] - 1];
                    expect(ball.visible).toBe(true);
                    expect(ball.texture.source).toBe(expected.texture!.source);
                    expect(ball.width).toBe(49 * factor);
                    expect(ball.offsetY).toBe((-62 + ballY[frame]) * factor);
                    expect(harness.avatarSprite().offsetY).toBe(
                        -harness.avatarSprite().height +
                            zoom / 4 +
                            bodyY[frame] * factor,
                    );
                    harness.tick();
                    harness.tick();
                }
                expect(
                    lookup.mock.calls.some(([name]) => name.includes('fx33_1_1_')),
                ).toBe(true);
                // A missing frame cannot leave the preceding bounce sprite on screen.
                lookup.mockReturnValue(undefined);
                harness.tick();
                harness.tick();
                expect(harness.visualization.getSprite(2)!.visible).toBe(false);
            } finally {
                harness.visualization.dispose();
                for (const frame of frames) frame.texture!.destroy(true);
                art.texture!.destroy(true);
                host.flushReclaim();
                expect(host.leasesLive).toBe(0);
            }
        },
    );
});
