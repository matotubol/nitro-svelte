import type { Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import type { LeaseBackend } from '../gpu/TextureLease';
import { TextureLease } from '../gpu/TextureLease';
import { createFakeTexture } from './FakeTexture';

type TestBackend = LeaseBackend & { generation: number; releases: TextureLease[] };

const createBackend = (): TestBackend => {
    const backend: TestBackend = {
        generation: 0,
        releases: [],
        handleFinalRelease: lease => backend.releases.push(lease),
    };

    return backend;
};

describe('TextureLease', () => {
    it('starts alive with one reference and releases back to its backend at zero', () => {
        const backend = createBackend();
        const texture = createFakeTexture(16, 16);
        const lease = new TextureLease(texture as unknown as Texture, backend, backend.generation);

        expect(lease.alive).toBe(true);

        lease.release();

        expect(lease.alive).toBe(false);
        expect(backend.releases).toEqual([lease]);
    });

    it('retain returns the same lease and delays the final release', () => {
        const backend = createBackend();
        const texture = createFakeTexture(16, 16);
        const lease = new TextureLease(texture as unknown as Texture, backend, backend.generation);

        expect(lease.retain()).toBe(lease);

        lease.release();

        expect(lease.alive).toBe(true);
        expect(backend.releases).toEqual([]);

        lease.release();

        expect(lease.alive).toBe(false);
        expect(backend.releases).toEqual([lease]);
    });

    it('double release throws in dev', () => {
        const backend = createBackend();
        const texture = createFakeTexture(16, 16);
        const lease = new TextureLease(texture as unknown as Texture, backend, backend.generation);

        lease.release();

        expect(() => lease.release()).toThrow(/double release/);

        // the extra release must not reach the backend twice
        expect(backend.releases).toEqual([lease]);
    });

    it('retain after final release throws in dev', () => {
        const backend = createBackend();
        const texture = createFakeTexture(16, 16);
        const lease = new TextureLease(texture as unknown as Texture, backend, backend.generation);

        lease.release();

        expect(() => lease.retain()).toThrow(/retain after final release/);
    });

    it('alive flips to false when the backend generation is bumped', () => {
        const backend = createBackend();
        const texture = createFakeTexture(16, 16);
        const lease = new TextureLease(texture as unknown as Texture, backend, backend.generation);

        expect(lease.alive).toBe(true);

        backend.generation++;

        expect(lease.alive).toBe(false);
    });

    it('alive flips to false when the texture is destroyed', () => {
        const backend = createBackend();
        const texture = createFakeTexture(16, 16);
        const lease = new TextureLease(texture as unknown as Texture, backend, backend.generation);

        texture.destroy();

        expect(lease.alive).toBe(false);
    });
});
