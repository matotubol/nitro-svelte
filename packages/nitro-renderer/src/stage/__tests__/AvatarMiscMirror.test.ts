import {
    AvatarActionStateType,
    AvatarBodyPartType as Body,
    AvatarFigurePartType as Part,
    AvatarGeometryType,
    AvatarScaleType,
    type IActionDefinition,
    type IAvatarImage,
} from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActiveActionData } from '../../avatar/actions/ActiveActionData';
import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImagePartContainer } from '../../avatar/AvatarImagePartContainer';
import { AvatarImageCache } from '../../avatar/cache/AvatarImageCache';
import { buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

afterEach(() => vi.restoreAllMocks());

describe('AS3 MISC arm mirroring', () => {
    it.each([
        ['wav', Part.MiscLeft, Part.MiscRight, Body.LeftArm],
        ['drk', Part.MiscRight, Part.MiscLeft, Body.RightArm],
    ] as const)(
        'keeps the authored %s arm asset in mirrored directions',
        (assetPartDefinition, part, opposite, body) => {
            const structure = buildStructure();
            const assets = new AssetAliasCollection();
            const host = new FakeAvatarRasterHost();
            const avatar = {
                getFigure: () => new AvatarFigureContainer('mc-1'),
            } as unknown as IAvatarImage;
            const cache = new AvatarImageCache(
                structure,
                avatar,
                assets,
                AvatarScaleType.Large,
                false,
                host,
            );
            const action = new ActiveActionData(AvatarActionStateType.Stand);

            action.definition = {
                id: 'mirror-test',
                assetPartDefinition,
            } as unknown as IActionDefinition;

            const getAsset = vi.spyOn(assets, 'getAsset').mockReturnValue(undefined);
            vi.spyOn(structure, 'getParts').mockReturnValue([
                new AvatarImagePartContainer(
                    body,
                    part,
                    123,
                    undefined,
                    [0],
                    action.definition,
                    false,
                    0,
                    opposite,
                ),
            ]);
            cache.setGeometryType(AvatarGeometryType.Vertical);
            cache.getBodyPartCache(body).setAction(action, 0);

            try {
                for (const direction of [4, 5, 6]) {
                    getAsset.mockClear();
                    cache.getBodyPartCache(body).direction = direction;
                    cache.getImageContainer(body, 0);

                    // AS3 mirrors this sprite itself, rather than swapping to the opposite arm.
                    expect(getAsset).toHaveBeenNthCalledWith(
                        1,
                        `h_${assetPartDefinition}_${part}_123_${direction}_0`,
                    );
                    expect(
                        getAsset.mock.calls.every(
                            ([name]) => !name.includes(`_${opposite}_`),
                        ),
                    ).toBe(true);
                }
            } finally {
                cache.dispose();
                host.flushReclaim();
            }
            expect(host.leasesLive).toBe(0);
        },
    );
});
