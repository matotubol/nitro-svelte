import type { AvatarGenderType, ExtractedImage } from '@nitrodevco/nitro-api';
import {
    AvatarActionStateType,
    AvatarScaleType,
    AvatarSetType,
} from '@nitrodevco/nitro-api';
import {
    AvatarImageView,
    AvatarPartImageView,
    GetAvatarRenderManager,
} from '@nitrodevco/nitro-renderer';

import { LruCache } from '#base/lib/LruCache';

/*
 * The figure-keyed imagery cache behind <AvatarImage>. A figure string fully
 * determines its pixels (composes only run once the figure's libraries are
 * downloaded), so the same face NEVER composes or reads back twice: 200 users
 * spamming chat cost one GPU extract per unique figure, not one per bubble. This is
 * the only file that may call GetAvatarRenderManager (see "Who may do what").
 */

/**
 * 'avatar' crops to the figure's visible bounds, so the image size changes with the
 * figure (taller hair -> taller image). 'imager' renders into the fixed Habbo imager
 * viewport, so every figure comes back the same size and stays put. 'face' is the
 * 50x50 head viewport — directions 2 and 3 only.
 */
export type AvatarCrop = 'avatar' | 'face' | 'imager' | 'part';

export type AvatarImageryRequest = {
    figure: string;
    gender: AvatarGenderType;
    headOnly: boolean;
    direction: number;
    scale: number;
    crop: AvatarCrop;
    effect?: number;
};

type ComposeAvatarImagery = (
    request: AvatarImageryRequest,
) => Promise<ExtractedImage | undefined>;

/*
 * createAvatarImageAsync resolves only once the figure's libraries have downloaded,
 * so a resolved compose is always the finished figure — no placeholder frame ever
 * enters the cache. Rule 5: the avatar is a pixi-backed object this compose creates,
 * so this compose disposes it, on every path.
 */
const composeAvatarImagery: ComposeAvatarImagery = async request => {
    if (request.crop === 'part') {
        const [type, id, ...colors] = request.figure.split('-');
        const set = GetAvatarRenderManager()
            .structureData.getSetType(type)
            ?.getPartSet(Number(id));
        return set
            ? await AvatarPartImageView.renderImage(set, colors.map(Number))
            : undefined;
    }
    if (request.effect && request.effect > 0)
        await GetAvatarRenderManager().downloadAvatarEffectAsync(request.effect);
    const avatar = await GetAvatarRenderManager().createAvatarImageAsync(
        request.figure,
        AvatarScaleType.Large,
        request.gender,
    );

    if (!avatar) return undefined;

    try {
        const setType = request.headOnly ? AvatarSetType.Head : AvatarSetType.Full;

        avatar.setDirection(AvatarSetType.Full, request.direction);
        avatar.setDirection(AvatarSetType.Head, request.direction);
        if (request.effect && request.effect > 0) {
            avatar.initActionAppends();
            avatar.appendAction(AvatarActionStateType.Effect, request.effect);
            avatar.endActionAppends();
        }

        return request.crop === 'avatar'
            ? await avatar.getCroppedImageAsync(setType, false, request.scale)
            : await AvatarImageView.render(avatar, {
                  type: request.crop,
                  setType,
                  scale: request.scale,
              });
    } finally {
        avatar.dispose();
    }
};

/*
 * Bound (leak rule 4): 256 data-url entries, ~2-6KB each — ~1MB ceiling. Entries are
 * plain strings, so eviction needs no release hook, and no scope reset applies:
 * the key is content-addressed (figure string -> pixels is deploy-stable), so an
 * entry outliving its room or connection is still correct.
 */
const CACHE_BUDGET = 256;

export class AvatarImagery {
    private readonly _compose: ComposeAvatarImagery;
    private readonly _cache: LruCache<string, ExtractedImage>;
    // single-flight: ten bubbles of the same speaker share ONE compose. A rejected
    // compose clears its slot and caches nothing, so the next request retries.
    private readonly _inflight = new Map<string, Promise<ExtractedImage | undefined>>();

    constructor(
        compose: ComposeAvatarImagery = composeAvatarImagery,
        budget: number = CACHE_BUDGET,
    ) {
        this._compose = compose;
        this._cache = new LruCache(budget);
    }

    load(request: AvatarImageryRequest): Promise<ExtractedImage | undefined> {
        const key = `${request.figure}|${request.gender}|${request.headOnly ? 1 : 0}|${request.direction}|${request.scale}|${request.crop}|${request.effect ?? 0}`;
        const cached = this._cache.get(key);

        if (cached) return Promise.resolve(cached);

        let pending = this._inflight.get(key);

        if (!pending) {
            pending = this._compose(request)
                .then(image => {
                    if (image) this._cache.set(key, image);

                    return image;
                })
                .finally(() => this._inflight.delete(key));

            this._inflight.set(key, pending);
        }

        return pending;
    }
}

export const avatarImagery = new AvatarImagery();
// Clothing browsing must not evict room faces or the dressed preview.
export const avatarPartImagery = new AvatarImagery(composeAvatarImagery, 512);
