import { describe, expect, it, vi } from 'vitest';

import { PlaneKind } from '../../room/object/PlaneKind';
import { RasterQueue } from '../frame/RasterQueue';
import { PlaneNode } from '../scene/PlaneNode';
import { PlaneRasterizer } from '../scene/PlaneRasterizer';

// no GPU here: the backend is a recorder, textures never leave Texture.EMPTY
const makePlane = (): PlaneNode => {
    const node = new PlaneNode(
        PlaneKind.WALL,
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 0, z: 3.6 },
        { x: 0, y: 8, z: 0 },
        [],
        1,
    );

    // scheduling test forces projection state; geometry math is covered elsewhere
    node.projectionVisible = true;
    node.width = 64;
    node.height = 128;

    return node;
};

const setup = () => {
    const backend = { rasterize: vi.fn(() => true) };
    const queue = new RasterQueue();
    const rasterizer = new PlaneRasterizer(queue, backend);

    return { backend, queue, rasterizer };
};

describe('PlaneRasterizer scheduling', () => {
    it('enqueues exactly one job for a dirty plane, none while already queued', () => {
        const { backend, queue, rasterizer } = setup();
        const node = makePlane();

        expect(rasterizer.sync([node], 64)).toBe(1);
        // second sync before the flush must not double-enqueue
        expect(rasterizer.sync([node], 64)).toBe(0);
        expect(queue.size).toBe(1);

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(1);
        expect(backend.rasterize).toHaveBeenCalledWith(node, 64);
        expect(node.dirty).toBe(false);
        expect(node.rasteredScale).toBe(64);
    });

    it('enqueues nothing for a clean plane', () => {
        const { backend, queue, rasterizer } = setup();
        const node = makePlane();

        rasterizer.sync([node], 64);
        queue.flush(32);
        backend.rasterize.mockClear();

        expect(rasterizer.sync([node], 64)).toBe(0);
        expect(queue.size).toBe(0);

        queue.flush(32);

        expect(backend.rasterize).not.toHaveBeenCalled();
    });

    it('re-jobs every plane on a zoom change', () => {
        const { backend, queue, rasterizer } = setup();
        const nodes = [makePlane(), makePlane(), makePlane()];

        rasterizer.sync(nodes, 64);
        queue.flush(32);
        backend.rasterize.mockClear();

        // clean at 64; the scale flip alone must re-raster all of them
        expect(rasterizer.sync(nodes, 32)).toBe(3);

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(3);

        for (const node of nodes) expect(node.rasteredScale).toBe(32);
    });

    it('re-jobs a plane dirtied by a material/mask change', () => {
        const { backend, queue, rasterizer } = setup();
        const node = makePlane();

        rasterizer.sync([node], 64);
        queue.flush(32);
        backend.rasterize.mockClear();

        node.markDirty();

        expect(rasterizer.sync([node], 64)).toBe(1);

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(1);
    });

    it('keeps a plane dirty when the backend cannot raster, then retries and heals', () => {
        const queue = new RasterQueue();

        let canDraw = false;

        const backend = { rasterize: vi.fn(() => canDraw) };
        const rasterizer = new PlaneRasterizer(queue, backend);
        const node = makePlane();

        rasterizer.sync([node], 64);
        queue.flush(32);

        // nothing was drawn: the plane must NOT be sealed clean with an empty texture
        expect(node.dirty).toBe(true);
        expect(node.rasteredScale).toBe(-1);

        // next frame re-enqueues it instead of skipping a "clean" blank plane
        expect(rasterizer.sync([node], 64)).toBe(1);

        canDraw = true;

        queue.flush(32);

        expect(node.dirty).toBe(false);
        expect(node.rasteredScale).toBe(64);
    });

    it('skips invisible and disposed planes, incl. jobs already queued at disposal', () => {
        const { backend, queue, rasterizer } = setup();
        const hidden = makePlane();
        const disposed = makePlane();
        const dying = makePlane();

        hidden.projectionVisible = false;
        disposed.disposed = true;

        expect(rasterizer.sync([hidden, disposed, dying], 64)).toBe(1);

        // disposal between sync and flush: the queued job must become a no-op
        dying.disposed = true;

        queue.flush(32);

        expect(backend.rasterize).not.toHaveBeenCalled();
    });
});
