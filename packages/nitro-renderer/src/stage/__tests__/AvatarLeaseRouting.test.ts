import type {
    ExtractedImage,
    IAvatarFigureContainer,
    IFigurePart,
    IFigurePartSet,
    IGraphicAsset,
    IStructureData,
} from '@nitrodevco/nitro-api';
import {
    AvatarActionStateType,
    AvatarFigurePartType,
    AvatarScaleType,
    AvatarSetType,
} from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import {
    Container,
    Rectangle,
    Sprite,
    Texture as PixiTexture,
    TextureSource,
} from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImage } from '../../avatar/AvatarImage';
import { AvatarImageView } from '../../avatar/AvatarImageView';
import { AvatarPartImageView } from '../../avatar/AvatarPartImageView';
import { GetAvatarRenderManager } from '../../avatar/GetAvatarRenderManager';
import {
    GetAvatarRasterHost,
    SetAvatarRasterHost,
} from '../../avatar/host/GetAvatarRasterHost';
import { extractHostImage } from '../../avatar/host/HostImageExtract';
import { TextureReadback } from '../../utils/TextureReadback';
import { buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

/**
 * THE ROUTING RULE, from the caller's side. A compose targeting page P must never
 * sample a texture whose source is page P, and what upholds it is that exactly one
 * avatar lease — `AvatarImage.getImage`'s composed frame — asks for `leaseFrame`
 * (slot-capable) while every intermediate that is later sampled or read back asks
 * for `leaseScratch` (TextureArena, never a slot).
 *
 * `AvatarRasterHost.test.ts` proves the two HOST methods route differently.
 * `AvatarImageLifecycle`/`SharedFullImageCache` prove the composed frame picks
 * `leaseFrame`. This file is the other half: every SAMPLED intermediate picks
 * `leaseScratch`. Each of these call sites was reverted to `leaseFrame` by hand and
 * left the whole suite green, silently re-opening the failure the split exists to
 * close — a `_largeScaledSmall` figure composing into the 64x50 class while a
 * 128x100 part rect resamples to 64x50 on the SAME page, i.e. attachment source ==
 * sampled source: a dropped pass and a garbage avatar on WebGPU, a silent feedback
 * loop on WebGL, and size-coincidence-gated so it is intermittent.
 *
 * Every case asserts the KIND of lease that produced the texture actually rendered
 * into, not merely a counter, because the counter alone cannot say which of two
 * leases in one compose was the intermediate.
 */
const structure = buildStructure();

const FIGURE = 'hd-180-1.hr-100-40.ch-210-61.lg-270-62.sh-300-61';

// A part asset big enough that its half-scale resample is a real, distinct size.
// `renderBodyPart` skips every part it cannot resolve, so without a resolvable asset
// the union image is empty, `renderBodyPart` returns undefined and the resample
// branch — the code B1/B4 are entirely about — is never reached at all.
const ASSET_WIDTH = 128;
const ASSET_HEIGHT = 100;

const stubAsset = (): IGraphicAsset => ({
    name: 'stub',
    source: undefined,
    texture: new PixiTexture({
        source: new TextureSource({ width: ASSET_WIDTH, height: ASSET_HEIGHT }),
    }),
    usesPalette: false,
    x: 0,
    y: 0,
    width: ASSET_WIDTH,
    height: ASSET_HEIGHT,
    offsetX: 0,
    offsetY: 0,
    flipH: false,
    flipV: false,
    rectangle: new Rectangle(0, 0, ASSET_WIDTH, ASSET_HEIGHT),
    recycle: () => undefined,
});

class StubAssets extends AssetAliasCollection {
    private _asset = stubAsset();

    public override getAsset(): IGraphicAsset {
        return this._asset;
    }
}

const createAvatar = (host: FakeAvatarRasterHost, scale: AvatarScaleType) => {
    const avatar = new AvatarImage(
        structure,
        new StubAssets(),
        new AvatarFigureContainer(FIGURE),
        scale,
        undefined,
        undefined,
        host,
    );

    avatar.initActionAppends();
    avatar.appendAction(AvatarActionStateType.Posture, AvatarActionStateType.Stand);
    avatar.endActionAppends();

    return avatar;
};

const EXTRACTED: ExtractedImage = {
    url: 'data:image/png;base64,',
    width: 1,
    height: 1,
};

describe('avatar lease routing: sampled intermediates never take a frame lease', () => {
    afterEach(() => {
        SetAvatarRasterHost(null);
        vi.restoreAllMocks();
    });

    /**
     * `AvatarImageCache.resampleBodyPart` — the h_50 half-scale body part. Its result
     * is sprited straight back into the compose tree (`new Sprite(ownedTexture
     * .texture)`) and that tree is rendered into the avatar's own frame target, so a
     * slot here and a slot there of one class share a page. It is also LONG-LIVED,
     * retained by `AvatarImageBodyPartContainer` for the cached part's lifetime, so a
     * coincidentally canonical size would hold an atlas cell indefinitely.
     */
    it('the h_50 body-part resample leases scratch, while the frame it feeds leases frame', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host, AvatarScaleType.LargeScaledSmall);

        const image = avatar.getImage(AvatarSetType.Full, false);

        expect(image).toBeDefined();

        // the branch really ran: a resample per body part, each one a lease and a
        // render of its own, all before the single composed frame
        expect(host.scratchLeases).toBeGreaterThan(0);
        expect(host.frameLeases).toBe(1);

        // and it is the RESAMPLE TARGETS that came from scratch — every render this
        // compose performed except the last (the composed frame) is an intermediate
        const targets = host.renderTargets;
        const composed = targets[targets.length - 1];

        expect(host.kindOf(composed)).toBe('frame');
        expect(composed).toBe(image);

        for (const target of targets.slice(0, -1))
            expect(host.kindOf(target)).toBe('scratch');

        // half scale, rounded — the size that can coincide with a canonical class
        expect(targets[0].width).toBe(Math.round(ASSET_WIDTH * 0.5));
        expect(targets[0].height).toBe(Math.round(ASSET_HEIGHT * 0.5));

        avatar.dispose();
    });

    /**
     * The other half of the same branch: at a scale with no resample there is exactly
     * ONE lease and it is the frame. Without this the case above would still pass if
     * the compose leased scratch for something unrelated.
     */
    it('a non-resampling scale takes no scratch lease at all', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host, AvatarScaleType.Large);

        expect(avatar.getImage(AvatarSetType.Full, false)).toBeDefined();

        expect(host.frameLeases).toBe(1);
        expect(host.scratchLeases).toBe(0);

        avatar.dispose();
    });

    /**
     * `HostImageExtract` — the readback wrapper behind every `AvatarRasterHost
     * .extract(container)`. Its size comes from MEASURED BOUNDS, so a coincidentally
     * canonical hit would mint a whole 16.8 MB page for one readback and move
     * `atlas.pages` — the number step 8 reads for drift — from imager and preview
     * traffic that has nothing to do with the room's working set.
     */
    it('the extract wrapper leases scratch for its readback target', async () => {
        const host = new FakeAvatarRasterHost();
        const readback = vi
            .spyOn(TextureReadback, 'readTextureImage')
            .mockResolvedValue(EXTRACTED);
        const source = new Container({
            children: [
                new Sprite(
                    new PixiTexture({
                        source: new TextureSource({ width: 90, height: 130 }),
                    }),
                ),
            ],
        });

        // 90x130 IS the atlas's largest canonical class: the bounds landing on one is
        // exactly the accident the routing — not the size — has to survive
        const image = await extractHostImage(host, {} as never, source);

        expect(image).toBe(EXTRACTED);
        expect(host.scratchLeases).toBe(1);
        expect(host.frameLeases).toBe(0);

        const target = host.renderTargets[0];

        expect(host.kindOf(target)).toBe('scratch');
        expect(target.width).toBe(90);
        expect(target.height).toBe(130);
        // and it is that same target the readback read, not some other texture
        expect(readback).toHaveBeenCalledWith({}, target);
    });

    it('reduces a cropped head after compositing the visible parts at full size', async () => {
        const host = new FakeAvatarRasterHost();
        const readback = vi
            .spyOn(TextureReadback, 'readTextureImage')
            .mockResolvedValue(EXTRACTED);
        const placeholder = new Sprite(PixiTexture.EMPTY);
        placeholder.width = 90;
        placeholder.height = 130;
        const head = new Sprite(
            new PixiTexture({
                source: new TextureSource({ width: 41, height: 43 }),
            }),
        );
        const source = new Container({ children: [placeholder, head] });

        await extractHostImage(host, {} as never, source, 0.5);

        const target = host.renderTargets[0];
        expect(host.kindOf(target)).toBe('scratch');
        expect([target.width, target.height]).toEqual([41, 43]);
        expect(readback).toHaveBeenCalledWith({}, target, 0.5);
        expect(placeholder.measurable).toBe(true);
    });

    /**
     * `AvatarImageView.createTexture` — the face/imager viewport. `avatar.getImage`
     * above it IS the composed frame, i.e. possibly an atlas slot, and it is sprited
     * into the tree this target receives. Only fixed-frame arithmetic keeps 50x50 off
     * a canonical class today, and `scale` is caller-supplied from a URL query.
     */
    it('the face view leases scratch for a target fed by the composed frame', async () => {
        const host = new FakeAvatarRasterHost();

        host.extractResult = EXTRACTED;
        SetAvatarRasterHost(host);

        const avatar = createAvatar(host, AvatarScaleType.Large);
        const composed = avatar.getImage(AvatarSetType.Full, false);

        expect(host.kindOf(composed)).toBe('frame');

        const before = host.renderTargets.length;

        expect(await AvatarImageView.render(avatar, { type: 'face' })).toBe(EXTRACTED);
        expect(GetAvatarRasterHost()).toBe(host);

        const target: Texture = host.renderTargets[before];

        // the view's own target: leased AFTER the composed frame, and never a slot
        expect(host.kindOf(target)).toBe('scratch');
        expect(target).not.toBe(composed);
        expect(target.width).toBe(50);
        expect(target.height).toBe(50);

        avatar.dispose();
    });

    /**
     * `AvatarPartImageView.renderImage` — the figure-part thumbnail, the fourth and
     * last lease site. Same argument as the extract wrapper and it is the strongest
     * case of it: the size comes from MEASURED ASSET BOUNDS with no rounding and no
     * fixed frame at all, so nothing but the routing keeps a wardrobe thumbnail from
     * consuming an atlas cell — or minting a 16.8 MB page — for a single readback.
     */
    it('the part-set thumbnail leases scratch for its readback target', async () => {
        const host = new FakeAvatarRasterHost();
        const manager = GetAvatarRenderManager();
        const asset = stubAsset();
        const figure = {} as IAvatarFigureContainer;

        host.extractResult = EXTRACTED;
        SetAvatarRasterHost(host);

        vi.spyOn(manager, 'createFigureContainer').mockReturnValue(figure);
        vi.spyOn(manager, 'isFigureContainerReady').mockReturnValue(true);
        vi.spyOn(manager, 'getAssetByName').mockReturnValue(asset);
        vi.spyOn(manager, 'structureData', 'get').mockReturnValue({
            getSetType: () => undefined,
        } as unknown as IStructureData);

        const part = {
            id: 210,
            type: AvatarFigurePartType.Chest,
            index: 0,
            colorLayerIndex: 0,
        } as IFigurePart;
        const partSet = {
            id: 210,
            type: AvatarFigurePartType.Chest,
            parts: [part],
        } as unknown as IFigurePartSet;

        expect(await AvatarPartImageView.renderImage(partSet, [])).toBe(EXTRACTED);

        expect(host.scratchLeases).toBe(1);
        expect(host.frameLeases).toBe(0);

        const target = host.renderTargets[0];

        expect(host.kindOf(target)).toBe('scratch');
        // the measured asset bounds, unrounded: nothing here is off a canonical class
        // by construction
        expect(target.width).toBe(ASSET_WIDTH);
        expect(target.height).toBe(ASSET_HEIGHT);
    });
});
