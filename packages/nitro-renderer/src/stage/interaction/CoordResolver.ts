import { PlaneKind } from '../../room/object/PlaneKind';
import type { IsoProjection, IsoVec2, IsoVec3 } from '../coords/IsoProjection';
import type { PlaneNode } from '../scene/PlaneNode';

// one plane probed at a projection-space point; tile math is the RoomLogic port
export type PlaneHit = {
    plane: PlaneNode;
    // axis distances from getPlanePosition (units of tiles along each side)
    planeX: number;
    planeY: number;
    tileX: number;
    tileY: number;
    tileZ: number;
    inBounds: boolean;
};

export type WallHit = {
    plane: PlaneNode;
    // RoomObjectWallMouseEvent inputs: distances scaled to side lengths + facing angle
    x: number;
    y: number;
    direction: number;
};

// Screen(projection-space) -> tile/wall resolution. Planes are hit GEOMETRICALLY as
// parallelograms — never by pixel readback; results match RoomLogic bit-for-bit.
export class CoordResolver {
    private _getProjection: () => IsoProjection;
    private _getPlanes: () => PlaneNode[];
    private _scratch: IsoVec2 = { x: 0, y: 0 };

    constructor(getProjection: () => IsoProjection, getPlanes: () => PlaneNode[]) {
        this._getProjection = getProjection;
        this._getPlanes = getPlanes;
    }

    // RoomLogic.mouseEvent tile math against PlaneNode data (same parser source)
    public resolvePlane(
        plane: PlaneNode,
        screenX: number,
        screenY: number,
    ): PlaneHit | undefined {
        const leftLen = plane.leftSideLength;
        const rightLen = plane.rightSideLength;

        if (!leftLen || !rightLen) return undefined;

        const pos = this._getProjection().getPlanePosition(
            screenX,
            screenY,
            plane.location,
            plane.leftSide,
            plane.rightSide,
            this._scratch,
        );
        const planeX = pos.x;
        const planeY = pos.y;

        return {
            plane,
            planeX,
            planeY,
            tileX:
                plane.leftSide.x * (planeX / leftLen) +
                plane.rightSide.x * (planeY / rightLen) +
                plane.location.x,
            tileY:
                plane.leftSide.y * (planeX / leftLen) +
                plane.rightSide.y * (planeY / rightLen) +
                plane.location.y,
            tileZ:
                plane.leftSide.z * (planeX / leftLen) +
                plane.rightSide.z * (planeY / rightLen) +
                plane.location.z,
            inBounds:
                planeX >= 0 && planeX < leftLen && planeY >= 0 && planeY < rightLen,
        };
    }

    // wall event angle: plane normal direction + 90, wrapped (RoomLogic port)
    public wallDirection(plane: PlaneNode): number {
        let direction = 90;

        if (plane.normalDirection) {
            direction = plane.normalDirection.x + 90;

            if (direction > 360) direction -= 360;
        }

        return direction;
    }

    public wallHit(hit: PlaneHit): WallHit {
        const plane = hit.plane;

        return {
            plane,
            x: (plane.leftSideLength * hit.planeX) / plane.leftSideLength,
            y: (plane.rightSideLength * hit.planeY) / plane.rightSideLength,
            direction: this.wallDirection(plane),
        };
    }

    // front-most in-bounds floor plane under a projection-space point
    public screenToTile(screenX: number, screenY: number): IsoVec3 | undefined {
        let best: PlaneHit | undefined = undefined;

        for (const plane of this._getPlanes()) {
            if (
                plane.type !== PlaneKind.FLOOR ||
                plane.disposed ||
                !plane.projectionVisible ||
                !plane.canBeVisible
            )
                continue;

            const hit = this.resolvePlane(plane, screenX, screenY);

            if (!hit?.inBounds) continue;

            // smaller sortDepth = closer to the viewer
            if (!best || hit.plane.sortDepth < best.plane.sortDepth) best = hit;
        }

        if (!best) return undefined;

        return { x: best.tileX, y: best.tileY, z: best.tileZ };
    }

    // front-most in-bounds wall/landscape plane under a projection-space point
    public screenToWall(
        screenX: number,
        screenY: number,
    ): (WallHit & { tile: IsoVec3 }) | undefined {
        let best: PlaneHit | undefined = undefined;

        for (const plane of this._getPlanes()) {
            if (plane.type !== PlaneKind.WALL && plane.type !== PlaneKind.LANDSCAPE)
                continue;
            if (plane.disposed || !plane.projectionVisible || !plane.canBeVisible)
                continue;

            const hit = this.resolvePlane(plane, screenX, screenY);

            if (!hit?.inBounds) continue;

            if (!best || hit.plane.sortDepth < best.plane.sortDepth) best = hit;
        }

        if (!best) return undefined;

        return {
            ...this.wallHit(best),
            tile: { x: best.tileX, y: best.tileY, z: best.tileZ },
        };
    }
}
