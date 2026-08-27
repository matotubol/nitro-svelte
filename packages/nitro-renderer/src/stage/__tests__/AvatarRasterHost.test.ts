import type { Container, Renderer } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { GpuService } from '../gpu/GpuService';
import { StageAvatarRasterHost } from '../adapters/StageAvatarRasterHost';

// headless GpuService: arena leases are real RenderTextures, no renderer needed
const setup = () => {
    const gpu = new GpuService();
    const host = new StageAvatarRasterHost(gpu);

    return { gpu, host };
};

describe('StageAvatarRasterHost', () => {
    it('lease draws from the arena and counts in gpu stats', () => {
        const { gpu, host } = setup();
        const handle = host.lease(64, 32);

        expect(handle.texture.width).toBe(64);
        expect(handle.texture.height).toBe(32);
        expect(handle.alive).toBe(true);
        expect(gpu.stats.leases).toBe(1);

        handle.release();

        expect(gpu.stats.leases).toBe(0);
    });

    it('a released texture is never reissued in the frame it was released', () => {
        const { gpu, host } = setup();
        const first = host.lease(64, 64);
        const texture = first.texture;

        first.release();

        // same frame: no reuse — a fresh lease must get a different texture
        expect(host.lease(64, 64).texture).not.toBe(texture);

        // one flush: release is double-buffered, still no reuse
        gpu.flushFrame();
        expect(host.lease(64, 64).texture).not.toBe(texture);

        // second flush: the texture finally re-enters the free list
        gpu.flushFrame();
        expect(host.lease(64, 64).texture).toBe(texture);
    });

    it('retain keeps a handle alive across one release', () => {
        const { gpu, host } = setup();
        const handle = host.lease(32, 32);

        handle.retain();
        handle.release();

        expect(handle.alive).toBe(true);
        expect(gpu.stats.leases).toBe(1);

        handle.release();

        expect(gpu.stats.leases).toBe(0);
    });

    it('reclaimTree defers destruction to the reclaim flush', () => {
        const { gpu, host } = setup();
        const destroy = vi.fn();
        const tree = { destroy } as unknown as Container;

        host.reclaimTree(tree);

        // eviction moment: nothing dies synchronously (mid-frame safety)
        expect(destroy).not.toHaveBeenCalled();

        gpu.flushFrame();
        expect(destroy).not.toHaveBeenCalled();

        gpu.flushFrame();
        expect(destroy).toHaveBeenCalledWith({ children: true });
    });

    it('render is a no-op headless and a clearing render with a renderer', () => {
        const { gpu, host } = setup();
        const handle = host.lease(16, 16);
        const container = {} as Container;

        // no renderer: must not throw, lease lifetimes still hold
        host.render(container, handle.texture);

        const render = vi.fn();

        gpu.init({ render } as unknown as Renderer);
        host.render(container, handle.texture);

        expect(render).toHaveBeenCalledTimes(1);
        expect(render).toHaveBeenCalledWith({ container, target: handle.texture, clear: true });
    });
});
