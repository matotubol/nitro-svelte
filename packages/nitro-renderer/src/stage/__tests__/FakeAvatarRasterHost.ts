import type { ExtractedImage } from '@nitrodevco/nitro-api';
import type { Container, Texture } from 'pixi.js';

import type {
    AvatarRasterHost,
    AvatarTextureHandle,
} from '../../avatar/host/AvatarRasterHost';
import { createFakeTexture } from './FakeTexture';

export type LeaseKind = 'frame' | 'scratch';

/**
 * THE avatar raster host double, in one place because three suites need it and three
 * copies of a double are three chances for one of them to stop distinguishing what
 * the production seam turns on.
 *
 * Counts leases and renders, defers every reclaim like the stage host does, and
 * throws on refcount misuse so lifetime bugs fail loudly.
 *
 * `leaseFrame` and `leaseScratch` differ only in ROUTING — a slot-capable arena
 * versus one that can never return a slot — and a double has no backend to express
 * that. So it records WHICH METHOD the caller asked for, per call and per resulting
 * Texture. That record is the only thing in the suite that can tell a composed frame
 * (which may be an atlas slot) from an intermediate (which must never be): while both
 * methods aliased onto one counter, `AvatarImage.getImage`'s compose lease could be
 * rerouted to `leaseScratch` — killing the atlas outright — with every test green.
 */
export class FakeAvatarRasterHost implements AvatarRasterHost {
    public leasesCreated = 0;
    public leasesLive = 0;
    public renders = 0;
    public frameLeases = 0;
    public scratchLeases = 0;
    public reclaimed: Container[] = [];
    public time = 0;
    // every render's target in order, so a test can ask which lease kind backed the
    // target actually drawn into — not merely how many of each kind were taken
    public renderTargets: Texture[] = [];
    // extract() rejects until a suite sets this: a readback double that silently
    // resolves undefined would let a broken extract path read as a working one
    public extractResult: ExtractedImage | undefined = undefined;

    private _kinds = new Map<Texture, LeaseKind>();
    // mirrors TextureLease's generation term: `alive` is false for every handle minted
    // on a device that has since been replaced, which is the only thing that tells a
    // holder its composed frame is a corpse
    private _generation = 0;

    public leaseFrame(width: number, height: number): AvatarTextureHandle {
        this.frameLeases++;

        return this.leaseAny(width, height, 'frame');
    }

    public leaseScratch(width: number, height: number): AvatarTextureHandle {
        this.scratchLeases++;

        return this.leaseAny(width, height, 'scratch');
    }

    /** Which lease method produced this texture; undefined if this host never did. */
    public kindOf(texture: Texture | undefined): LeaseKind | undefined {
        return texture ? this._kinds.get(texture) : undefined;
    }

    // the device is replaced: every handle minted before this call is stale, exactly as
    // AtlasArena/TextureArena.invalidateAll makes every pre-restart lease stale
    public restartDevice(): void {
        this._generation++;
    }

    public render(_container: Container, target: Texture): void {
        this.renders++;
        this.renderTargets.push(target);
    }

    public reclaimTree(tree: Container): void {
        // deferred: nothing may die at the call site
        this.reclaimed.push(tree);
    }

    public flushReclaim(): void {
        for (const tree of this.reclaimed.splice(0)) {
            if (!(tree as { destroyed?: boolean }).destroyed)
                tree.destroy?.({ children: true });
        }
    }

    public extract(): Promise<ExtractedImage> {
        return this.extractResult
            ? Promise.resolve(this.extractResult)
            : Promise.reject(new Error('not used'));
    }

    public now(): number {
        return this.time;
    }

    private leaseAny(
        width: number,
        height: number,
        kind: LeaseKind,
    ): AvatarTextureHandle {
        const fake = createFakeTexture(width, height);
        const texture = fake as unknown as Texture;
        const generation = this._generation;
        const currentGeneration = (): number => this._generation;

        this.leasesCreated++;
        this.leasesLive++;
        this._kinds.set(texture, kind);

        let refs = 1;
        const onFinalRelease = (): void => {
            this.leasesLive--;
        };

        return {
            get texture() {
                return texture;
            },
            get alive() {
                return (
                    refs > 0 && !fake.destroyed && generation === currentGeneration()
                );
            },
            retain() {
                if (refs <= 0) throw new Error('retain after final release');

                refs++;

                return this;
            },
            release() {
                if (refs <= 0) throw new Error('double release');

                if (--refs === 0) onFinalRelease();
            },
        };
    }
}
