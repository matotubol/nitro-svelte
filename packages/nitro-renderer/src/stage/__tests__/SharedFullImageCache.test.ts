import { AvatarActionStateType, AvatarScaleType, AvatarSetType } from '@nitrodevco/nitro-api';
import type { Container, RenderTexture } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImage } from '../../avatar/AvatarImage';
import { SharedFullImageCache } from '../../avatar/cache/SharedFullImageCache';
import type { AvatarRasterHost, AvatarTextureHandle } from '../../avatar/host/AvatarRasterHost';
import { buildStructure } from './avatarResolutionCorpus';
import { createFakeTexture } from './FakeTexture';

// same double as AvatarImageLifecycle: counts leases/renders, throws on refcount misuse
class FakeHost implements AvatarRasterHost {
    public leasesCreated = 0;
    public leasesLive = 0;
    public renders = 0;

    public lease(width: number, height: number): AvatarTextureHandle {
        const texture = createFakeTexture(width, height);

        this.leasesCreated++;
        this.leasesLive++;

        const drop = () => this.leasesLive--;

        let refs = 1;

        return {
            get texture() {
                return texture as unknown as RenderTexture;
            },
            get alive() {
                return (refs > 0) && !texture.destroyed;
            },
            retain() {
                if (refs <= 0) throw new Error('retain after final release');

                refs++;

                return this;
            },
            release() {
                if (refs <= 0) throw new Error('double release');

                if (--refs === 0) drop();
            },
        };
    }

    public render(): void {
        this.renders++;
    }

    public reclaimTree(tree: Container): void {
        void tree;
    }

    public extractImage(): Promise<never> {
        return Promise.reject(new Error('not used'));
    }

    public extractBase64(): Promise<never> {
        return Promise.reject(new Error('not used'));
    }

    public now(): number {
        return 0;
    }
}

const structure = buildStructure();

const FIG_A = 'hd-180-1.hr-100-40.ch-210-61.lg-270-62.sh-300-61';
const FIG_B = 'hd-600-2.hr-500-45.ch-665-92.lg-700-100.sh-730-61';

const createAvatar = (host: FakeHost, shared: SharedFullImageCache, figure: string = FIG_A) =>
    new AvatarImage(structure, new AssetAliasCollection(), new AvatarFigureContainer(figure), AvatarScaleType.Large, undefined, undefined, host, shared);

const appendPosture = (avatar: AvatarImage, posture: AvatarActionStateType) => {
    avatar.initActionAppends();
    avatar.appendAction(AvatarActionStateType.Posture, posture);
    avatar.endActionAppends();
};

describe('SharedFullImageCache', () => {
    it('identical figures share one composed frame: one lease, one render, same texture', () => {
        const host = new FakeHost();
        const shared = new SharedFullImageCache();
        const first = createAvatar(host, shared);
        const second = createAvatar(host, shared);

        appendPosture(first, AvatarActionStateType.Stand);
        appendPosture(second, AvatarActionStateType.Stand);

        const image = first.getImage(AvatarSetType.Full, false);

        expect(image).toBeDefined();
        expect(second.getImage(AvatarSetType.Full, false)).toBe(image);
        expect(host.renders).toBe(1);
        expect(host.leasesCreated).toBe(1);
        expect(shared.size).toBe(1);

        first.dispose();
        second.dispose();
    });

    it('different figures never share', () => {
        const host = new FakeHost();
        const shared = new SharedFullImageCache();
        const first = createAvatar(host, shared, FIG_A);
        const second = createAvatar(host, shared, FIG_B);

        appendPosture(first, AvatarActionStateType.Stand);
        appendPosture(second, AvatarActionStateType.Stand);

        const imageA = first.getImage(AvatarSetType.Full, false);

        expect(second.getImage(AvatarSetType.Full, false)).not.toBe(imageA);
        expect(host.renders).toBe(2);
        expect(shared.size).toBe(2);

        first.dispose();
        second.dispose();
    });

    it('unkeyed postures (sit) stay per-instance and never enter the shared cache', () => {
        const host = new FakeHost();
        const shared = new SharedFullImageCache();
        const first = createAvatar(host, shared);
        const second = createAvatar(host, shared);

        appendPosture(first, AvatarActionStateType.Sit);
        appendPosture(second, AvatarActionStateType.Sit);

        const imageA = first.getImage(AvatarSetType.Full, false);

        expect(second.getImage(AvatarSetType.Full, false)).not.toBe(imageA);
        expect(host.renders).toBe(2);
        expect(shared.size).toBe(0);

        first.dispose();
        second.dispose();
    });

    it('user disposal leaves only the cache reference; clear releases it', () => {
        const host = new FakeHost();
        const shared = new SharedFullImageCache();
        const first = createAvatar(host, shared);
        const second = createAvatar(host, shared);

        appendPosture(first, AvatarActionStateType.Stand);
        appendPosture(second, AvatarActionStateType.Stand);

        first.getImage(AvatarSetType.Full, false);
        second.getImage(AvatarSetType.Full, false);

        first.dispose();
        second.dispose();

        expect(host.leasesLive).toBe(1);

        shared.clear();

        expect(host.leasesLive).toBe(0);
    });

    it('LRU eviction stays within budget and releases only the cache ref', () => {
        const host = new FakeHost();
        const shared = new SharedFullImageCache();

        for (let index = 0; index < 65; index++) shared.put(`key-${index}`, host.lease(10, 10), host);

        expect(shared.size).toBe(64);
        expect(host.leasesLive).toBe(64);

        // a user-held ref keeps an evicted entry's texture alive
        const kept = shared.get('key-1', host)?.retain();

        expect(kept).toBeDefined();

        for (let index = 65; index < 130; index++) shared.put(`key-${index}`, host.lease(10, 10), host);

        expect(shared.get('key-1', host)).toBeUndefined();
        expect(kept?.alive).toBe(true);

        kept?.release();
        shared.clear();

        expect(host.leasesLive).toBe(0);
    });

    it('entries composed on one raster host are a miss for another', () => {
        const hostA = new FakeHost();
        const hostB = new FakeHost();
        const shared = new SharedFullImageCache();

        shared.put('key', hostA.lease(10, 10), hostA);

        expect(shared.get('key', hostB)).toBeUndefined();
        // the stale entry is pruned and its ref released
        expect(shared.size).toBe(0);
        expect(hostA.leasesLive).toBe(0);
    });
});
