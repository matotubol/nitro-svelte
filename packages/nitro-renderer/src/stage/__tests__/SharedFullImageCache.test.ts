import {
    AvatarActionStateType,
    AvatarScaleType,
    AvatarSetType,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImage } from '../../avatar/AvatarImage';
import { SharedFullImageCache } from '../../avatar/cache/SharedFullImageCache';
import { buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

const structure = buildStructure();

const FIG_A = 'hd-180-1.hr-100-40.ch-210-61.lg-270-62.sh-300-61';
const FIG_B = 'hd-600-2.hr-500-45.ch-665-92.lg-700-100.sh-730-61';

const createAvatar = (
    host: FakeAvatarRasterHost,
    shared: SharedFullImageCache,
    figure: string = FIG_A,
) =>
    new AvatarImage(
        structure,
        new AssetAliasCollection(),
        new AvatarFigureContainer(figure),
        AvatarScaleType.Large,
        undefined,
        undefined,
        host,
        shared,
    );

const appendPosture = (avatar: AvatarImage, posture: AvatarActionStateType) => {
    avatar.initActionAppends();
    avatar.appendAction(AvatarActionStateType.Posture, posture);
    avatar.endActionAppends();
};

describe('SharedFullImageCache', () => {
    it('identical figures share one composed frame: one lease, one render, same texture', () => {
        const host = new FakeAvatarRasterHost();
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
        // the shared entry is a COMPOSED FRAME, so it must have come from leaseFrame:
        // the L2 hands the same object to every avatar with this figure, and a frame
        // routed to leaseScratch is one that can never be an atlas slot — the atlas
        // would hold nothing and every counter would read healthy
        expect(host.frameLeases).toBe(1);
        expect(host.scratchLeases).toBe(0);
        expect(shared.size).toBe(1);

        first.dispose();
        second.dispose();
    });

    it('different figures never share', () => {
        const host = new FakeAvatarRasterHost();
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
        const host = new FakeAvatarRasterHost();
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
        const host = new FakeAvatarRasterHost();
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
        const host = new FakeAvatarRasterHost();
        const shared = new SharedFullImageCache();

        for (let index = 0; index < 65; index++)
            shared.put(`key-${index}`, host.leaseFrame(10, 10), host);

        expect(shared.size).toBe(64);
        expect(host.leasesLive).toBe(64);

        // a user-held ref keeps an evicted entry's texture alive
        const kept = shared.get('key-1', host)?.retain();

        expect(kept).toBeDefined();

        for (let index = 65; index < 130; index++)
            shared.put(`key-${index}`, host.leaseFrame(10, 10), host);

        expect(shared.get('key-1', host)).toBeUndefined();
        expect(kept?.alive).toBe(true);

        kept?.release();
        shared.clear();

        expect(host.leasesLive).toBe(0);
    });

    it('entries composed on one raster host are a miss for another', () => {
        const hostA = new FakeAvatarRasterHost();
        const hostB = new FakeAvatarRasterHost();
        const shared = new SharedFullImageCache();

        shared.put('key', hostA.leaseFrame(10, 10), hostA);

        expect(shared.get('key', hostB)).toBeUndefined();
        // the stale entry is pruned and its ref released
        expect(shared.size).toBe(0);
        expect(hostA.leasesLive).toBe(0);
    });
});
