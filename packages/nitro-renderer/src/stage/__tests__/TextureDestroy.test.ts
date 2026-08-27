import { BindGroup, RenderTexture } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TextureUtils } from '../../utils/TextureUtils';

// Pins the pixi fact TextureUtils.destroyTexture encodes: the WebGPU batcher parks
// every batched source+style in cached BindGroups that are never evicted, and their
// 'change' listeners warn when a still-held resource is destroyed. A cached group is
// simulated directly; the primitive must destroy warn-free while every
// 'destroy'-keyed teardown listener still runs.
describe('TextureUtils.destroyTexture', () => {
    afterEach(() => vi.restoreAllMocks());

    it('destroys a bind-group-held texture without bind-group warnings', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;
        const bindGroup = new BindGroup({ 0: source, 1: source.style });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onDestroy = vi.fn();

        source.once('destroy', onDestroy);

        TextureUtils.destroyTexture(texture);

        expect(texture.destroyed).toBe(true);
        expect(source.destroyed).toBe(true);
        expect(onDestroy).toHaveBeenCalledTimes(1);
        expect(warn).not.toHaveBeenCalled();
        expect(bindGroup.resources).toBeTruthy();
    });

    it('destroys a bare source (asset atlas eviction) without warnings', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;

        new BindGroup({ 0: source, 1: source.style });

        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        TextureUtils.destroySource(source);

        expect(source.destroyed).toBe(true);
        expect(warn).not.toHaveBeenCalled();
    });

    it('control: a raw destroy(true) warns from the held bind group — the fact the primitive exists for', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });

        new BindGroup({ 0: texture.source, 1: texture.source.style });

        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        // if a pixi upgrade makes this stop warning, the batch bind-group cache got
        // fixed upstream and destroyTexture can collapse to texture.destroy(true)
        texture.destroy(true);

        expect(warn).toHaveBeenCalled();
    });

    it('tolerates undefined, null and already-destroyed textures', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });

        TextureUtils.destroyTexture(texture);

        expect(() => {
            TextureUtils.destroyTexture(texture);
            TextureUtils.destroyTexture(undefined);
            TextureUtils.destroyTexture(null);
            TextureUtils.destroySource(undefined);
            TextureUtils.destroySource(null);
        }).not.toThrow();
    });
});
