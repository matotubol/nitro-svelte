import { Sprite, Texture } from 'pixi.js';

import { PlaneKind } from '../../room/object/PlaneKind';
import type { IsoProjection, IsoVec3 } from '../coords/IsoProjection';
import type { GpuService } from '../gpu/GpuService';
import type { TextureLease } from '../gpu/TextureLease';

export type PlaneBitmapMaskDef = {
    type: string;
    leftSideLoc: number;
    rightSideLoc: number;
};
export type PlaneRectangleMaskDef = {
    leftSideLoc: number;
    rightSideLoc: number;
    leftSideLength: number;
    rightSideLength: number;
};

export type PlaneVec3 = { x: number; y: number; z: number };

const length3 = (v: PlaneVec3): number => Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);

// Retained plane: one masked Sprite + one arena lease. Never renders itself; the
// rasterizer swaps the lease. Old lease release funnels destruction through gpu reclaim.
export class PlaneNode {
    public readonly type: PlaneKind;
    public readonly location: PlaneVec3;
    public readonly leftSide: PlaneVec3;
    public readonly rightSide: PlaneVec3;
    public readonly leftSideLength: number;
    public readonly rightSideLength: number;
    public readonly normal: PlaneVec3;
    public readonly normalLength: number;
    public readonly secondaryNormals: { v: PlaneVec3; len: number }[] = [];
    public readonly textureOffsetX: number;
    public readonly textureOffsetY: number;
    public readonly textureMaxX: number;
    public readonly textureMaxY: number;
    public readonly randomSeed: number;
    public readonly sprite: Sprite;

    // material plane id ('111', '201', ...); a raster-signature input
    public id = 'default';
    // parser plane normal direction (wall angle source for wall-item mouse events)
    public normalDirection: PlaneVec3 | null = null;
    // legacy shading constant (FLOOR_COLOR_LEFT etc.), applied as scene sprite tint
    public shadeColor = 0xffffff;
    public canBeVisible = true;

    public bitmapMasks: PlaneBitmapMaskDef[] = [];
    public rectangleMasks: PlaneRectangleMaskDef[] = [];

    // projection results (corners relative to their min; min is the sprite position)
    public cornerA: PlaneVec3 = { x: 0, y: 0, z: 0 };
    public cornerB: PlaneVec3 = { x: 0, y: 0, z: 0 };
    public cornerC: PlaneVec3 = { x: 0, y: 0, z: 0 };
    public cornerD: PlaneVec3 = { x: 0, y: 0, z: 0 };
    public screenX = 0;
    public screenY = 0;
    public width = 0;
    public height = 0;
    public relativeDepth = 0;
    public sortDepth = 0;
    public projectionVisible = false;
    public maskNormal: PlaneVec3 = { x: 0, y: 0, z: 0 };

    public lease: TextureLease | null = null;
    public disposed = false;

    // signature model: a raster is valid iff the signature it was built from still
    // matches the plane's current inputs; no imperative dirty flags
    private _invalidation = 0;
    private _geometrySig = '';
    private _maskSig = '';
    private _rasteredSig: string | null = null;
    private _rasteredScale = -1;
    private _pendingSig: string | null = null;

    private _scratch: IsoVec3 = { x: 0, y: 0, z: 0 };

    constructor(
        type: PlaneKind,
        location: PlaneVec3,
        leftSide: PlaneVec3,
        rightSide: PlaneVec3,
        secondaryNormals: PlaneVec3[],
        randomSeed: number,
        textureOffsetX = 0,
        textureOffsetY = 0,
        textureMaxX = 0,
        textureMaxY = 0,
    ) {
        this.type = type;
        // explicit copies: sources may be Vector3d instances whose x/y/z are getters
        this.location = { x: location.x, y: location.y, z: location.z };
        this.leftSide = { x: leftSide.x, y: leftSide.y, z: leftSide.z };
        this.rightSide = { x: rightSide.x, y: rightSide.y, z: rightSide.z };
        this.leftSideLength = length3(leftSide);
        this.rightSideLength = length3(rightSide);

        const normal = {
            x: leftSide.y * rightSide.z - leftSide.z * rightSide.y,
            y: leftSide.z * rightSide.x - leftSide.x * rightSide.z,
            z: leftSide.x * rightSide.y - leftSide.y * rightSide.x,
        };
        const normalLength = length3(normal);

        if (normalLength > 0) {
            normal.x *= 1 / normalLength;
            normal.y *= 1 / normalLength;
            normal.z *= 1 / normalLength;
        }

        this.normal = normal;
        this.normalLength = length3(normal);

        for (const entry of secondaryNormals) {
            if (!entry) continue;

            const v = { x: entry.x, y: entry.y, z: entry.z };

            this.secondaryNormals.push({ v, len: length3(v) });
        }

        this.randomSeed = randomSeed;
        this.textureOffsetX = textureOffsetX;
        this.textureOffsetY = textureOffsetY;
        this.textureMaxX = textureMaxX;
        this.textureMaxY = textureMaxY;

        this.sprite = new Sprite(Texture.EMPTY);
        this.sprite.visible = false;
    }

    // manual invalidation is just another signature input
    public markDirty(): void {
        this._invalidation++;
    }

    // everything that determines this plane's pixels; externals = material + generation
    public rasterSignature(scale: number, externals: string): string {
        return `${this.localSignature()}${scale}|${externals}`;
    }

    // a raster is needed unless a sealed or in-flight raster already matches
    public needsRaster(signature: string): boolean {
        return this._rasteredSig !== signature && this._pendingSig !== signature;
    }

    public get rasterEligible(): boolean {
        return !this.disposed && this.projectionVisible && this.canBeVisible;
    }

    // one in-flight signature; a newer sync overwrites it (input changed mid-flight)
    public beginRaster(signature: string): void {
        this._pendingSig = signature;
    }

    // job start: release the slot only if no newer signature superseded this job
    public finishPending(signature: string): void {
        if (this._pendingSig === signature) this._pendingSig = null;
    }

    // successful raster stores the signature it was built FROM (captured at job build)
    public sealRaster(signature: string, scale: number): void {
        this._rasteredSig = signature;
        this._rasteredScale = scale;
    }

    // derived views of the old flag triple (tests/debug); read-only by design
    public get dirty(): boolean {
        return (
            this._rasteredSig === null ||
            !this._rasteredSig.startsWith(this.localSignature())
        );
    }

    public get queued(): boolean {
        return this._pendingSig !== null;
    }

    public get rasteredScale(): number {
        return this._rasteredScale;
    }

    private localSignature(): string {
        return `${this._invalidation}|${this.id}|${this._geometrySig}|${this._maskSig}|`;
    }

    // port of RoomPlane.updateVisibilityAndCorners + updateCorners against a fixed projection
    public updateGeometry(projection: IsoProjection): void {
        if (
            projection.cosAngleWithDirectionAxis(
                this.normal.x,
                this.normal.y,
                this.normal.z,
                this.normalLength,
            ) > -0.001
        ) {
            this.projectionVisible = false;

            return;
        }

        for (const entry of this.secondaryNormals) {
            if (
                projection.cosAngleWithDirectionAxis(
                    entry.v.x,
                    entry.v.y,
                    entry.v.z,
                    entry.len,
                ) > -0.001
            ) {
                this.projectionVisible = false;

                return;
            }
        }

        const loc = this.location;
        const left = this.leftSide;
        const right = this.rightSide;

        projection.getScreenPosition(loc.x, loc.y, loc.z, this.cornerA);
        projection.getScreenPosition(
            loc.x + right.x,
            loc.y + right.y,
            loc.z + right.z,
            this.cornerB,
        );
        projection.getScreenPosition(
            loc.x + left.x + right.x,
            loc.y + left.y + right.y,
            loc.z + left.z + right.z,
            this.cornerC,
        );
        projection.getScreenPosition(
            loc.x + left.x,
            loc.y + left.y,
            loc.z + left.z,
            this.cornerD,
        );

        // origin is the room object location: (0,0,0) for the room plane set
        projection.getScreenPosition(0, 0, 0, this._scratch);

        const originZ = this._scratch.z;

        this.cornerA.x = Math.round(this.cornerA.x);
        this.cornerA.y = Math.round(this.cornerA.y);
        this.cornerB.x = Math.round(this.cornerB.x);
        this.cornerB.y = Math.round(this.cornerB.y);
        this.cornerC.x = Math.round(this.cornerC.x);
        this.cornerC.y = Math.round(this.cornerC.y);
        this.cornerD.x = Math.round(this.cornerD.x);
        this.cornerD.y = Math.round(this.cornerD.y);

        const minX = Math.min(
            this.cornerA.x,
            this.cornerB.x,
            this.cornerC.x,
            this.cornerD.x,
        );
        const maxX =
            Math.max(this.cornerA.x, this.cornerB.x, this.cornerC.x, this.cornerD.x) -
            minX;
        const minY = Math.min(
            this.cornerA.y,
            this.cornerB.y,
            this.cornerC.y,
            this.cornerD.y,
        );
        const maxY =
            Math.max(this.cornerA.y, this.cornerB.y, this.cornerC.y, this.cornerD.y) -
            minY;

        this.cornerA.x -= minX;
        this.cornerB.x -= minX;
        this.cornerC.x -= minX;
        this.cornerD.x -= minX;
        this.cornerA.y -= minY;
        this.cornerB.y -= minY;
        this.cornerC.y -= minY;
        this.cornerD.y -= minY;

        this.width = maxX;
        this.height = maxY;
        this.screenX = minX;
        this.screenY = minY;

        let relativeDepth =
            Math.max(this.cornerA.z, this.cornerB.z, this.cornerC.z, this.cornerD.z) -
            originZ;

        if (this.type === PlaneKind.FLOOR) {
            relativeDepth -= (loc.z + Math.min(0, left.z, right.z)) * 8;
        } else if (this.type === PlaneKind.LANDSCAPE) {
            relativeDepth += 0.02;
        }

        this.relativeDepth = relativeDepth;
        this.projectionVisible = true;

        // mask asset variant selection needs the plane normal in view space
        projection.getCoordinatePosition(
            this.normal.x,
            this.normal.y,
            this.normal.z,
            this.maskNormal,
        );

        // corner quad + extent are the geometric raster inputs (positions are scene-side)
        this._geometrySig = `${this.cornerA.x},${this.cornerA.y};${this.cornerB.x},${this.cornerB.y};${this.cornerC.x},${this.cornerC.y};${this.cornerD.x},${this.cornerD.y};${this.width}x${this.height}`;
    }

    public resetBitmapMasks(): void {
        if (!this.bitmapMasks.length) return;

        this.bitmapMasks = [];
        this.refreshMaskSig();
    }

    public addBitmapMask(
        type: string,
        leftSideLoc: number,
        rightSideLoc: number,
    ): boolean {
        for (const mask of this.bitmapMasks) {
            if (
                mask.type === type &&
                mask.leftSideLoc === leftSideLoc &&
                mask.rightSideLoc === rightSideLoc
            )
                return false;
        }

        this.bitmapMasks.push({ type, leftSideLoc, rightSideLoc });
        this.refreshMaskSig();

        return true;
    }

    public addRectangleMask(
        leftSideLoc: number,
        rightSideLoc: number,
        leftSideLength: number,
        rightSideLength: number,
    ): boolean {
        for (const mask of this.rectangleMasks) {
            if (
                mask.leftSideLoc === leftSideLoc &&
                mask.rightSideLoc === rightSideLoc &&
                mask.leftSideLength === leftSideLength &&
                mask.rightSideLength === rightSideLength
            )
                return false;
        }

        this.rectangleMasks.push({
            leftSideLoc,
            rightSideLoc,
            leftSideLength,
            rightSideLength,
        });
        this.refreshMaskSig();

        return true;
    }

    // same mask set rebuilt in the same order yields the same signature — no re-raster
    private refreshMaskSig(): void {
        let sig = '';

        for (const mask of this.bitmapMasks)
            sig += `b${mask.type},${mask.leftSideLoc},${mask.rightSideLoc};`;
        for (const mask of this.rectangleMasks)
            sig += `r${mask.leftSideLoc},${mask.rightSideLoc},${mask.leftSideLength},${mask.rightSideLength};`;

        this._maskSig = sig;
    }

    // device loss / gpu error: drop the stale lease; the caller's generation bump
    // (a signature input) is what forces the re-raster
    public releaseGpu(): void {
        if (this.lease) {
            this.lease.release();
            this.lease = null;
        }

        this.sprite.texture = Texture.EMPTY;
    }

    // ordered teardown: lease release funnels the GPU destroy through the reclaim queue
    public dispose(gpu: GpuService): void {
        if (this.disposed) return;

        this.disposed = true;

        if (this.lease) {
            this.lease.release();
            this.lease = null;
        }

        this.sprite.removeFromParent();
        gpu.reclaim(this.sprite);
    }
}
