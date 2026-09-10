import type { IMaskEntry } from '@nitrodevco/nitro-api';
import { Container, Graphics, Matrix, Sprite, Texture, TilingSprite } from 'pixi.js';

import { PlaneKind } from '../../room/object/PlaneKind';
import { SubmitTally } from '../../utils/SubmitTally';
import { IsoProjection, type IsoVec3 } from '../coords/IsoProjection';
import type { RasterQueue } from '../frame/RasterQueue';
import type { GpuService } from '../gpu/GpuService';
import type { TextureLease } from '../gpu/TextureLease';
import { landscapeItemPosition } from './LandscapeAnimation';
import type { PlaneMaterialAdapter } from './PlaneMaterialAdapter';
import type { PlaneNode } from './PlaneNode';

export type PlaneRasterBackend = {
    // false = nothing was drawn (no renderer/device); the plane keeps its old signature
    rasterize(node: PlaneNode, scale: number): boolean;
};

// signature inputs owned outside the node: material identity/readiness, gpu generation
export type PlaneExternalsFn = (node: PlaneNode, scale: number) => string;

// Schedules budget-capped raster jobs; a plane needs raster iff no successful or
// in-flight raster matches its current input signature. The backend owns the GPU work.
export class PlaneRasterizer {
    private _queue: RasterQueue;
    private _backend: PlaneRasterBackend;
    private _externals: PlaneExternalsFn;

    constructor(
        queue: RasterQueue,
        backend: PlaneRasterBackend,
        externals: PlaneExternalsFn = () => '',
    ) {
        this._queue = queue;
        this._backend = backend;
        this._externals = externals;
    }

    public sync(nodes: readonly PlaneNode[], scale: number): number {
        let enqueued = 0;

        for (const node of nodes) {
            if (!node.rasterEligible) continue;

            const signature = node.rasterSignature(scale, this._externals(node, scale));

            if (!node.needsRaster(signature)) continue;

            node.beginRaster(signature);

            this._queue.enqueue(() => {
                node.finishPending(signature);

                if (!node.rasterEligible) return;

                // success seals the signature captured at job build — if inputs moved
                // mid-flight the next sync sees the mismatch and re-rasters (self-heal);
                // a skipped raster seals nothing, so blank planes retry next frame
                if (this._backend.rasterize(node, scale))
                    node.sealRaster(signature, scale);
            });

            enqueued++;
        }

        return enqueued;
    }
}

// Floor raster parameters, pure for tests. The raster is a straightened top-down
// grid at pixelsPerUnit px per tile; side lengths stay fractional so quarter-tile
// stair strips raster at true resolution instead of collapsing to a smeared row.
// tilePosition anchors the repeating tile texture to the WORLD grid: the offsets
// carry -((worldMinCorner + 0.5) fractional part), so every floor plane — whatever
// its own corner — samples one continuous pattern and tile lines stay put across
// stair strips.
export const computeFloorRaster = (
    leftLength: number,
    rightLength: number,
    textureOffsetX: number,
    textureOffsetY: number,
    pixelsPerUnit: number,
    textureWidth: number,
    textureHeight: number,
): { width: number; height: number; tileX: number; tileY: number } => {
    const x = textureOffsetX * pixelsPerUnit;
    const y = textureOffsetY * pixelsPerUnit;

    return {
        width: Math.max(1, Math.round(leftLength * pixelsPerUnit)),
        height: Math.max(1, Math.round(rightLength * pixelsPerUnit)),
        tileX:
            textureWidth > 0 ? ((x % textureWidth) + textureWidth) % textureWidth : 0,
        tileY:
            textureHeight > 0
                ? ((y % textureHeight) + textureHeight) % textureHeight
                : 0,
    };
};

// The RoomPlane raster recipe re-hosted: throwaway TilingSprite+mask scene, one
// renderer.render({target: lease}), everything torn down via the reclaim queue.
export class GpuPlaneRasterBackend implements PlaneRasterBackend {
    private _gpu: GpuService;
    private _adapter: PlaneMaterialAdapter;
    private _p0: IsoVec3 = { x: 0, y: 0, z: 0 };
    private _p1: IsoVec3 = { x: 0, y: 0, z: 0 };
    private _p2: IsoVec3 = { x: 0, y: 0, z: 0 };
    private _p3: IsoVec3 = { x: 0, y: 0, z: 0 };

    constructor(
        gpu: GpuService,
        adapter: PlaneMaterialAdapter,
        private _animationTime: () => number = () => 0,
    ) {
        this._gpu = gpu;
        this._adapter = adapter;
    }

    public rasterize(node: PlaneNode, scale: number): boolean {
        const renderer = this._gpu.renderer;

        if (!renderer) return false;

        const projection = IsoProjection.rasterProjection(scale);
        const { texture, color } = this._adapter.getMaterial(node.id, node.type, scale);

        // side lengths stay fractional: legacy rasters round(len * px-per-unit), so a
        // 3.6-unit wall and a 0.25-tile stair strip keep their true proportions
        let width = node.leftSideLength;
        let height = node.rightSideLength;
        let tileX = 0;
        let tileY = 0;

        switch (node.type) {
            case PlaneKind.FLOOR: {
                const origin = projection.getScreenPosition(0, 0, 0, this._p0);
                const pixelsPerUnit = Math.abs(
                    origin.x - projection.getScreenPosition(1, 0, 0, this._p3).x,
                );
                const raster = computeFloorRaster(
                    node.leftSideLength,
                    node.rightSideLength,
                    node.textureOffsetX,
                    node.textureOffsetY,
                    pixelsPerUnit,
                    texture.width,
                    texture.height,
                );

                width = raster.width;
                height = raster.height;
                tileX = raster.tileX;
                tileY = raster.tileY;
                break;
            }

            case PlaneKind.WALL: {
                const origin = projection.getScreenPosition(0, 0, 0, this._p0);
                const yEnd = projection.getScreenPosition(0, 0, height, this._p1);
                const xEnd = projection.getScreenPosition(0, width, 0, this._p2);

                width = Math.round(Math.abs(origin.x - xEnd.x));
                height = Math.round(Math.abs(origin.y - yEnd.y));

                tileX = node.textureOffsetX * texture.width;
                tileY = node.textureOffsetY * texture.height;
                break;
            }

            case PlaneKind.LANDSCAPE: {
                const origin = projection.getScreenPosition(0, 0, 0, this._p0);
                const yEnd = projection.getScreenPosition(0, 0, 1, this._p1);
                const xEnd = projection.getScreenPosition(0, 1, 0, this._p2);

                width = Math.round(Math.abs((origin.x - xEnd.x) * width));
                height = Math.round(Math.abs((origin.y - yEnd.y) * height));

                // legacy samples src(x + offset); TilingSprite samples src(x - tilePosition),
                // so the accumulated panorama offset enters negated
                tileX = -Math.trunc(node.textureOffsetX * Math.abs(origin.x - xEnd.x));
                tileY = -Math.trunc(node.textureOffsetY * Math.abs(origin.y - yEnd.y));
                break;
            }
        }

        if (width < 1) width = 1;
        if (height < 1) height = 1;

        // built first: a throw inside leaves nothing else to clean up (self-releasing)
        const maskLease = this.buildMergedMask(node, scale, width, height);
        const container = new Container();
        let lease: TextureLease | null = null;
        let installed = false;
        try {
            const planeSprite = new TilingSprite({
                texture,
                width,
                height,
                tilePosition: { x: tileX, y: tileY },
                tint: color,
            });

            container.addChild(planeSprite);
            if (node.type === PlaneKind.LANDSCAPE) {
                const clip = new Graphics().rect(0, 0, width, height).fill(0xffffff);
                container.addChild(clip);
                container.mask = clip;
                const layers = this._adapter.getLandscapeLayers(
                    node.id,
                    scale,
                    node.maskNormal.x,
                );
                const time = this._animationTime();
                for (const layer of layers) {
                    const panoramaWidth = Math.max(
                        width,
                        (node.textureMaxX * scale) / 2,
                    );
                    const panoramaHeight = Math.max(height, node.textureMaxY * scale);
                    for (const item of layer.items ?? []) {
                        const x =
                            landscapeItemPosition(
                                item.x,
                                item.speedX,
                                node.textureMaxX,
                                panoramaWidth,
                                time,
                            ) + tileX;
                        const y =
                            landscapeItemPosition(
                                item.y,
                                item.speedY,
                                node.textureMaxY,
                                panoramaHeight,
                                time,
                            ) + tileY;
                        for (const wrapX of [0, -panoramaWidth, panoramaWidth]) {
                            for (const wrapY of [0, -panoramaHeight, panoramaHeight]) {
                                if (
                                    x + wrapX >= width ||
                                    x + wrapX + item.texture.width <= 0 ||
                                    y + wrapY >= height ||
                                    y + wrapY + item.texture.height <= 0
                                )
                                    continue;
                                container.addChild(
                                    new Sprite({
                                        texture: item.texture,
                                        x: Math.round(x + wrapX),
                                        y: Math.round(y + wrapY),
                                    }),
                                );
                            }
                        }
                    }
                    const period = layer.columns.reduce(
                        (sum, column) =>
                            sum + Math.max(...column.map(frame => frame.width)),
                        0,
                    );
                    if (period <= 0) continue;
                    let x = (((tileX % period) + period) % period) - period;
                    while (x < width) {
                        for (const column of layer.columns) {
                            const columnWidth = Math.max(
                                ...column.map(frame => frame.width),
                            );
                            const columnHeight = column.reduce(
                                (sum, frame) => sum + frame.height,
                                0,
                            );
                            let y = layer.bottom ? height - columnHeight : 0;
                            for (const frame of column) {
                                const sprite = new Sprite({
                                    texture: frame,
                                    x,
                                    y,
                                    tint: layer.color,
                                });
                                container.addChild(sprite);
                                y += frame.height;
                            }
                            x += columnWidth;
                        }
                    }
                }
            }

            if (maskLease) {
                const maskSprite = new Sprite(maskLease.texture);

                planeSprite.setMask({
                    mask: maskSprite,
                    channel: 'alpha',
                    inverse: true,
                });
                container.addChild(maskSprite);
            }

            const targetWidth = Math.max(1, node.width);
            const targetHeight = Math.max(1, node.height);

            lease = this._gpu.lease(targetWidth, targetHeight);

            lease.texture.source.label = `stage_plane_${node.type}`;

            SubmitTally.note();
            renderer.render({
                target: lease.texture,
                container,
                transform: this.getMatrixForDimensions(node, width, height),
                clear: true,
            });

            // swap the retained sprite onto the fresh lease; old lease frees via reclaim
            const oldLease = node.lease;

            node.lease = lease;
            node.sprite.texture = lease.texture;
            installed = true;

            if (oldLease) oldLease.release();

            return true;
        } finally {
            if (lease && !installed) lease.release();
            if (maskLease) maskLease.release();

            this._gpu.reclaimTree(container);
        }
    }

    // port of RoomPlane.getMergedMasks: bitmap + rectangle masks merged into one lease
    private buildMergedMask(
        node: PlaneNode,
        scale: number,
        width: number,
        height: number,
    ) {
        if (
            (!node.bitmapMasks.length && !node.rectangleMasks.length) ||
            width <= 0 ||
            height <= 0
        )
            return null;

        const renderer = this._gpu.renderer;

        if (!renderer) return null;

        const masks: IMaskEntry[] = [];

        for (const mask of node.bitmapMasks) {
            const entry = this._adapter.getMaskEntry(
                mask.type,
                scale,
                node.maskNormal,
                width - (width * mask.leftSideLoc) / node.leftSideLength,
                height - (height * mask.rightSideLoc) / node.rightSideLength,
            );

            if (entry) masks.push(entry);
        }

        for (const mask of node.rectangleMasks) {
            const posX = width - (width * mask.leftSideLoc) / node.leftSideLength;
            const posY = height - (height * mask.rightSideLoc) / node.rightSideLength;
            const maskWidth = (width * mask.leftSideLength) / node.leftSideLength;
            const maskHeight = (height * mask.rightSideLength) / node.rightSideLength;

            masks.push({
                texture: Texture.WHITE,
                position: {
                    x: Math.trunc(posX - maskWidth),
                    y: Math.trunc(posY - maskHeight),
                },
                size: { width: Math.trunc(maskWidth), height: Math.trunc(maskHeight) },
            });
        }

        if (!masks.length) return null;

        const maskLease = this._gpu.lease(width, height);
        const container = new Container();

        // a throwing mask render must not strand the lease: the signature model retries
        // failed rasters at the animation cadence, which would mint one lost lease per
        // attempt for as long as the failure persists
        try {
            for (const entry of masks) {
                const sprite = new Sprite(entry.texture);

                if (entry.position !== undefined)
                    sprite.position.set(entry.position.x, entry.position.y);
                if (entry.size !== undefined)
                    sprite.setSize(entry.size.width, entry.size.height);
                if (entry.scale !== undefined)
                    sprite.scale.set(entry.scale.x, entry.scale.y);
                if (entry.rotation !== undefined) sprite.rotation = entry.rotation;

                container.addChild(sprite);
            }

            SubmitTally.note();
            renderer.render({
                target: maskLease.texture,
                container,
                clear: true,
            });
        } catch (error) {
            maskLease.release();

            throw error;
        } finally {
            this._gpu.reclaimTree(container);
        }

        return maskLease;
    }

    private getMatrixForDimensions(
        node: PlaneNode,
        width: number,
        height: number,
    ): Matrix {
        let a = node.cornerD.x - node.cornerC.x;
        let b = node.cornerD.y - node.cornerC.y;
        let c = node.cornerB.x - node.cornerC.x;
        let d = node.cornerB.y - node.cornerC.y;

        if (node.type === PlaneKind.WALL || node.type === PlaneKind.LANDSCAPE) {
            if (Math.abs(c - width) <= 1) c = width;
            if (Math.abs(d - width) <= 1) d = width;
            if (Math.abs(a - height) <= 1) a = height;
            if (Math.abs(b - height) <= 1) b = height;
        }

        const matrix = new Matrix(c / width, d / width, a / height, b / height);

        matrix.translate(node.cornerC.x, node.cornerC.y);

        return matrix;
    }
}
