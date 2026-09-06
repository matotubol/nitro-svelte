import type { IGraphicAssetCollection } from '@nitrodevco/nitro-api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AvatarAssetDownloadLibrary } from '../../avatar/AvatarAssetDownloadLibrary';
import { EffectAssetDownloadLibrary } from '../../avatar/EffectAssetDownloadLibrary';

const manager = vi.hoisted(() => ({
    getCollection: vi.fn<(name: string) => IGraphicAssetCollection | undefined>(),
    downloadAsset: vi.fn<(url: string) => Promise<boolean>>(),
}));
vi.mock('#renderer/assets', () => ({ GetAssetManager: () => manager }));

const collection = { data: { type: 'fx', animations: [{ name: 'fx.281' }] } } as IGraphicAssetCollection;

describe('avatar collection namespaces', () => {
    beforeEach(() => vi.resetAllMocks());

    it('does not mistake matching furniture for a loaded figure or effect', () => {
        manager.getCollection.mockImplementation(name => name === 'shared' ? collection : undefined);
        const figure = new AvatarAssetDownloadLibrary('shared', 1, '/figure/%libname%/manifest.json', vi.fn());
        const effect = new EffectAssetDownloadLibrary('shared', 1, '/effect/%libname%/manifest.json', vi.fn());
        expect(figure.isLoaded).toBe(false);
        expect(effect.isLoaded).toBe(false);
        expect(manager.getCollection).toHaveBeenCalledWith('figures/shared');
        expect(manager.getCollection).toHaveBeenCalledWith('effects/shared');
    });

    it('loads the scoped effect while keeping source animation and library names', async () => {
        let loaded = false;
        manager.getCollection.mockImplementation(name => name === 'effects/shared' && loaded ? collection : undefined);
        manager.downloadAsset.mockImplementation(() => { loaded = true; return Promise.resolve(true); });
        const settled = vi.fn();
        const effect = new EffectAssetDownloadLibrary('shared', 1, '/effect/%libname%/manifest.json', settled);
        await effect.downloadAssetAsync();
        expect(effect.isLoaded).toBe(true);
        expect(effect.libraryName).toBe('shared');
        expect(effect.animations).toEqual([{ name: 'fx.281' }]);
        expect(manager.downloadAsset).toHaveBeenCalledWith('/effect/shared/manifest.json');
        expect(settled).toHaveBeenCalledWith(effect);
    });

    it('retains animations when its scoped effect collection was already loaded', () => {
        manager.getCollection.mockImplementation(name => name === 'effects/shared' ? collection : undefined);
        const effect = new EffectAssetDownloadLibrary('shared', 1, '/effect/%libname%/manifest.json', vi.fn());
        expect(effect.isLoaded).toBe(true);
        expect(effect.animations).toEqual([{ name: 'fx.281' }]);
    });
});
