import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
    AvatarActionStateType,
    AvatarScaleType,
    AvatarSetType,
} from '@nitrodevco/nitro-api';
import type { Container, Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImage } from '../../avatar/AvatarImage';
import { AvatarImageBodyPartContainer } from '../../avatar/AvatarImageBodyPartContainer';
import { SharedFullImageCache } from '../../avatar/cache/SharedFullImageCache';
import { buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';
import { type FakeTexture } from './FakeTexture';

const structure = buildStructure();

const FIG_A = 'hd-180-1.hr-100-40.ch-210-61.lg-270-62.sh-300-61';
const FIG_B = 'hd-600-2.hr-500-45.ch-665-92.lg-700-100.sh-730-61';

const createAvatar = (host: FakeAvatarRasterHost, figure: string = FIG_A) =>
    new AvatarImage(
        structure,
        new AssetAliasCollection(),
        new AvatarFigureContainer(figure),
        AvatarScaleType.Large,
        undefined,
        undefined,
        host,
    );

const appendPosture = (avatar: AvatarImage, posture: AvatarActionStateType) => {
    avatar.initActionAppends();
    avatar.appendAction(AvatarActionStateType.Posture, posture);
    avatar.endActionAppends();
};

describe('AvatarImage lifecycle on an injected raster host', () => {
    it('renders through the injected host and returns the host-leased texture', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Sit);

        const image = avatar.getImage(AvatarSetType.Full, false);

        expect(image).toBeDefined();
        expect(host.leasesCreated).toBe(1);
        expect(host.renders).toBe(1);
        expect((image as unknown as FakeTexture).destroyed).toBe(false);

        avatar.dispose();
    });

    /**
     * R2/R5: the one line the whole atlas exists for. `AvatarImage.getImage` is the
     * ONLY caller of `leaseFrame`, and changing that word to `leaseScratch` left the
     * entire suite green — `GpuService.leaseAvatarTarget` never called from
     * production, zero pages, zero slots, every avatar frame back on its own
     * TextureArena RenderTexture, and the step-8 acceptance list reading BETTER than
     * green (`atlas.pages` 0 <= 8, `spillsAtCap` 0, `max(used/size)` 0, and
     * `pagesReclaimed` 0 indistinguishable from "the room never grew").
     *
     * The negative half is not decoration: a compose that also took a scratch lease
     * would mean an intermediate had crept into this path, which is the routing bug
     * in the other direction.
     */
    it('a composed frame leases through leaseFrame, and never through leaseScratch', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Sit);

        expect(avatar.getImage(AvatarSetType.Full, false)).toBeDefined();

        expect(host.frameLeases).toBe(1);
        expect(host.scratchLeases).toBe(0);
        // and the two counters account for every lease the compose took
        expect(host.frameLeases + host.scratchLeases).toBe(host.leasesCreated);

        avatar.dispose();
    });

    it('idle getImage costs zero host work and keeps the texture identity', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Sit);

        const first = avatar.getImage(AvatarSetType.Full, false);
        const renders = host.renders;

        // idle frames: no state change -> no leases, no renders, same texture
        for (let frame = 0; frame < 5; frame++)
            expect(avatar.getImage(AvatarSetType.Full, false)).toBe(first);

        expect(host.renders).toBe(renders);
        expect(host.leasesCreated).toBe(1);

        avatar.dispose();
    });

    // R1: the unchanged-early-return was the ONE read of `_image` with no `alive` check,
    // and it is the read every non-animating holder takes —
    // `FurnitureMannequinVisualization.getTexture` parks its result in a furniture
    // sprite record that re-fetches only on a model/animation change. After a device
    // restart the handle is a corpse over a 1x1 stub source (the arenas retire every
    // lease of the dead generation), so handing it back would leave the mannequin blank
    // forever with nothing left to trigger a recompose.
    it('a device restart makes an idle getImage recompose instead of handing back a corpse', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Sit);

        const first = avatar.getImage(AvatarSetType.Full, false);

        expect(host.leasesCreated).toBe(1);
        // nothing changed: the early return serves the same object, as it must
        expect(avatar.getImage(AvatarSetType.Full, false)).toBe(first);
        expect(host.renders).toBe(1);

        host.restartDevice();

        const afterRestart = avatar.getImage(AvatarSetType.Full, false);

        expect(afterRestart).toBeDefined();
        expect(afterRestart).not.toBe(first);
        expect(host.leasesCreated).toBe(2);
        expect(host.renders).toBe(2);

        avatar.dispose();
    });

    it('an animation tick costs exactly one render, in place, on the owned texture', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Sit);

        const first = avatar.getImage(AvatarSetType.Full, false);

        avatar.updateAnimationByFrames(1);

        // exclusive owned texture at unchanged size: repaint in place, identity stable
        expect(avatar.getImage(AvatarSetType.Full, false)).toBe(first);
        expect(host.renders).toBe(2);
        expect(host.leasesCreated).toBe(1);

        avatar.dispose();
    });

    it('full-image cache serves repeat frames with a single render each (no clone pass)', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Stand);

        const frames: (Texture | undefined)[] = [];

        // stand keys on frame % 4: first cycle renders once per frame (legacy rendered twice)
        for (let frame = 0; frame < 4; frame++) {
            frames.push(avatar.getImage(AvatarSetType.Full, false));
            avatar.updateAnimationByFrames(1);
        }

        expect(host.renders).toBe(4);

        // second cycle: pure cache hits, zero renders, identical textures
        for (let frame = 0; frame < 4; frame++) {
            expect(avatar.getImage(AvatarSetType.Full, false)).toBe(frames[frame]);
            avatar.updateAnimationByFrames(1);
        }

        expect(host.renders).toBe(4);
        expect(host.leasesCreated).toBe(4);

        avatar.dispose();

        expect(host.leasesLive).toBe(0);
    });

    it('full-image cache eviction stays within its budget and releases leases', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Stand);

        // 8 directions = 8 distinct cache keys against a budget of 5
        for (let direction = 0; direction < 8; direction++) {
            avatar.setDirection(AvatarSetType.Full, direction);
            avatar.getImage(AvatarSetType.Full, false);
        }

        expect(host.leasesCreated).toBe(8);
        // 5 cached (the current image is a retain on one of them), 3 evicted and released
        expect(host.leasesLive).toBe(5);

        avatar.dispose();

        expect(host.leasesLive).toBe(0);
    });

    it('figure churn does not leak: lease count returns to baseline after dispose', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Stand);

        for (let cycle = 0; cycle < 10; cycle++) {
            expect(avatar.updateFigure(cycle % 2 ? FIG_A : FIG_B)).toBe(true);
            avatar.getImage(AvatarSetType.Full, false);

            // per-figure state only: current image + at most one cached frame
            expect(host.leasesLive).toBeLessThanOrEqual(2);
        }

        avatar.dispose();

        expect(host.leasesLive).toBe(0);
    });

    it('dispose is idempotent and never double-releases', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Stand);
        avatar.getImage(AvatarSetType.Full, false);

        avatar.dispose();
        avatar.dispose();

        expect(host.leasesLive).toBe(0);
        expect(avatar.disposed).toBe(true);
    });

    it('dispose unpins the avatar from the shared structure dynamic-part registry', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);
        const spy = vi.spyOn(structure, 'removeDynamicItems');

        avatar.dispose();

        expect(spy).toHaveBeenCalledWith(avatar);

        spy.mockRestore();
    });

    it('render-pass scaffolding is reclaimed deferred, never destroyed at the call site', () => {
        const host = new FakeAvatarRasterHost();
        const avatar = createAvatar(host);

        appendPosture(avatar, AvatarActionStateType.Sit);
        avatar.getImage(AvatarSetType.Full, false);

        expect(host.reclaimed.length).toBeGreaterThan(0);

        for (const tree of host.reclaimed) expect(tree.destroyed).toBe(false);

        host.flushReclaim();
        avatar.dispose();
    });

    it('body part disposal defers its tree and releases its owned texture once', () => {
        const host = new FakeAvatarRasterHost();
        const tree = {
            destroyed: false,
            destroy: () => undefined,
        } as unknown as Container;
        const owned = host.leaseFrame(10, 10);
        const part = new AvatarImageBodyPartContainer(
            host,
            tree,
            { x: 0, y: 0 } as never,
            true,
            owned,
        );

        part.dispose();

        expect(host.reclaimed).toContain(tree);
        expect(tree.destroyed).toBe(false);
        expect(host.leasesLive).toBe(0);

        // idempotent: a second dispose must not double-release the owned lease
        part.dispose();

        expect(host.reclaimed.length).toBe(1);
    });

    it('a figure with missing libraries renders but never publishes to the caches', () => {
        const host = new FakeAvatarRasterHost();
        const shared = new SharedFullImageCache();
        const putSpy = vi.spyOn(shared, 'put');
        const avatar = new AvatarImage(
            structure,
            new AssetAliasCollection(),
            new AvatarFigureContainer(FIG_A),
            AvatarScaleType.Large,
            undefined,
            undefined,
            host,
            shared,
            () => false,
        );

        appendPosture(avatar, AvatarActionStateType.Stand);

        for (let frame = 0; frame < 4; frame++) {
            expect(avatar.getImage(AvatarSetType.Full, false)).toBeDefined();
            avatar.updateAnimationByFrames(1);
        }

        expect(putSpy).not.toHaveBeenCalled();

        // the second cycle must re-render: nothing entered the full-image cache
        const renders = host.renders;

        for (let frame = 0; frame < 4; frame++) {
            avatar.getImage(AvatarSetType.Full, false);
            avatar.updateAnimationByFrames(1);
        }

        expect(host.renders).toBeGreaterThan(renders);

        avatar.dispose();

        expect(host.leasesLive).toBe(0);
    });

    it('a fully loaded figure publishes composed frames to the shared cache', () => {
        const host = new FakeAvatarRasterHost();
        const shared = new SharedFullImageCache();
        const putSpy = vi.spyOn(shared, 'put');
        const avatar = new AvatarImage(
            structure,
            new AssetAliasCollection(),
            new AvatarFigureContainer(FIG_A),
            AvatarScaleType.Large,
            undefined,
            undefined,
            host,
            shared,
            () => true,
        );

        appendPosture(avatar, AvatarActionStateType.Stand);
        avatar.getImage(AvatarSetType.Full, false);

        expect(putSpy).toHaveBeenCalled();

        avatar.dispose();
    });

    it('avatar imaging code never calls .destroy( outside the host boundary', () => {
        const avatarDir = fileURLToPath(new URL('../../avatar/', import.meta.url));
        const offenders: string[] = [];

        const walk = (dir: string): void => {
            for (const entry of readdirSync(dir, { withFileTypes: true })) {
                if (entry.isDirectory()) {
                    if (entry.name !== 'host') walk(`${dir}${entry.name}/`);

                    continue;
                }

                if (!entry.name.endsWith('.ts') || entry.name.endsWith('.d.ts'))
                    continue;

                if (/\.destroy\(/.test(readFileSync(`${dir}${entry.name}`, 'utf8')))
                    offenders.push(`${dir}${entry.name}`);
            }
        };

        walk(avatarDir);

        expect(offenders).toEqual([]);
    });
});
