import { describe, expect, it, vi } from 'vitest';

import type { ExtractedImage } from '@nitrodevco/nitro-api';
import { AvatarGenderType } from '@nitrodevco/nitro-api';
import type { AvatarImageryRequest } from '../avatarImagery';
import { AvatarImagery } from '../avatarImagery';

/*
 * The whole point of the cache: a room of 200 users spamming chat costs one GPU
 * compose + readback per unique figure|crop key — concurrent requests coalesce,
 * results stick until evicted, failures never poison a key.
 */

const request = (
    figure: string,
    overrides: Partial<AvatarImageryRequest> = {},
): AvatarImageryRequest => ({
    figure,
    gender: AvatarGenderType.Male,
    headOnly: true,
    direction: 2,
    scale: 1,
    crop: 'face',
    ...overrides,
});

const image = (figure: string): ExtractedImage => ({
    url: `data:${figure}`,
    width: 50,
    height: 50,
});

describe('AvatarImagery', () => {
    it('coalesces concurrent same-key loads into one compose', async () => {
        let release: (value: ExtractedImage) => void = () => undefined;

        const compose = vi.fn(
            () =>
                new Promise<ExtractedImage>(resolve => {
                    release = resolve;
                }),
        );
        const imagery = new AvatarImagery(compose);

        const first = imagery.load(request('fig-a'));
        const second = imagery.load(request('fig-a'));

        release(image('fig-a'));

        expect(await first).toEqual(image('fig-a'));
        expect(await second).toEqual(image('fig-a'));
        expect(compose).toHaveBeenCalledTimes(1);
    });

    it('serves repeat loads from the cache without recomposing', async () => {
        const compose = vi.fn((req: AvatarImageryRequest) =>
            Promise.resolve(image(req.figure)),
        );
        const imagery = new AvatarImagery(compose);

        await imagery.load(request('fig-a'));
        await imagery.load(request('fig-a'));

        expect(compose).toHaveBeenCalledTimes(1);

        // any key component change is a different image
        await imagery.load(request('fig-a', { direction: 4 }));

        expect(compose).toHaveBeenCalledTimes(2);
    });

    it('does not cache failures or undefined composes; the next load retries', async () => {
        const compose = vi
            .fn<(req: AvatarImageryRequest) => Promise<ExtractedImage | undefined>>()
            .mockRejectedValueOnce(new Error('renderer unavailable'))
            .mockResolvedValueOnce(undefined)
            .mockResolvedValue(image('fig-a'));
        const imagery = new AvatarImagery(compose);

        await expect(imagery.load(request('fig-a'))).rejects.toThrow(
            'renderer unavailable',
        );
        expect(await imagery.load(request('fig-a'))).toBeUndefined();
        expect(await imagery.load(request('fig-a'))).toEqual(image('fig-a'));
        expect(compose).toHaveBeenCalledTimes(3);
    });

    it('evicts least-recently-used entries at the budget and recomposes them on return', async () => {
        const compose = vi.fn((req: AvatarImageryRequest) =>
            Promise.resolve(image(req.figure)),
        );
        const imagery = new AvatarImagery(compose, 2);

        await imagery.load(request('fig-a'));
        await imagery.load(request('fig-b'));
        // touch a so b is the LRU victim when c arrives
        await imagery.load(request('fig-a'));
        await imagery.load(request('fig-c'));

        expect(compose).toHaveBeenCalledTimes(3);

        await imagery.load(request('fig-a'));
        expect(compose).toHaveBeenCalledTimes(3);

        await imagery.load(request('fig-b'));
        expect(compose).toHaveBeenCalledTimes(4);
    });
});
