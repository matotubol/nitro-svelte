import { type IVector3D, Vector3d } from '@nitrodevco/nitro-api';

import { RoomPlaneMaskData } from './RoomPlaneMaskData';

// One emitted plane: location plus the two side vectors spanning it, with derived normals.
export class RoomPlaneData {
    public static PLANE_UNDEFINED: number = 0;
    public static PLANE_FLOOR: number = 1;
    public static PLANE_WALL: number = 2;
    public static PLANE_LANDSCAPE: number = 3;
    public static PLANE_BILLBOARD: number = 4;

    private _type: number;
    private _loc: Vector3d = new Vector3d();
    private _leftSide: Vector3d = new Vector3d();
    private _rightSide: Vector3d = new Vector3d();
    private _normal: Vector3d = new Vector3d();
    private _normalDirection: Vector3d = new Vector3d();
    private _secondaryNormals: Vector3d[] = [];
    private _masks: RoomPlaneMaskData[] = [];

    constructor(
        type: number,
        loc: IVector3D,
        leftSideLoc: IVector3D,
        rightSideLoc: IVector3D,
        secondaryNormals: IVector3D[],
    ) {
        this._type = type;
        this._loc.assign(loc);
        this._leftSide.assign(leftSideLoc);
        this._rightSide.assign(rightSideLoc);

        if (leftSideLoc && rightSideLoc) {
            this._normal = Vector3d.crossProduct(leftSideLoc, rightSideLoc);
            this._normalDirection = RoomPlaneData.calculateNormalDirection(this._normal);
        }

        if (secondaryNormals) {
            for (const secondaryNormal of secondaryNormals) {
                // undefined entries and zero-length vectors are skipped; the rest are normalized
                if (!secondaryNormal || !(secondaryNormal.length > 0)) continue;

                const normal = new Vector3d();

                normal.assign(secondaryNormal);
                normal.multiply(1 / normal.length);

                this._secondaryNormals.push(normal);
            }
        }
    }

    // Normal as (azimuth, altitude) degrees in [0, 360); straight up/down collapse to fixed altitudes.
    private static calculateNormalDirection(normal: IVector3D): Vector3d {
        let directionX = 0;
        let directionY = 0;

        if (normal.x !== 0 || normal.y !== 0) {
            directionX = 360 + (Math.atan2(normal.y, normal.x) / Math.PI) * 180;

            if (directionX >= 360) directionX = directionX - 360;

            const horizontal = Math.sqrt(normal.x * normal.x + normal.y * normal.y);

            directionY = 360 + (Math.atan2(normal.z, horizontal) / Math.PI) * 180;

            if (directionY >= 360) directionY = directionY - 360;
        } else if (normal.z < 0) {
            directionY = 90;
        } else {
            directionY = 270;
        }

        return new Vector3d(directionX, directionY, 0);
    }

    public get type(): number {
        return this._type;
    }

    public get loc(): IVector3D {
        return this._loc;
    }

    public get leftSide(): IVector3D {
        return this._leftSide;
    }

    public get rightSide(): IVector3D {
        return this._rightSide;
    }

    public get normal(): IVector3D {
        return this._normal;
    }

    public get normalDirection(): IVector3D {
        return this._normalDirection;
    }

    public get secondaryNormalCount(): number {
        return this._secondaryNormals.length;
    }

    public get maskCount(): number {
        return this._masks.length;
    }

    public getSecondaryNormal(index: number): IVector3D {
        const loc = new Vector3d();

        if (index >= 0 && index < this.secondaryNormalCount) loc.assign(this._secondaryNormals[index]);

        return loc;
    }

    public addMask(leftSideLoc: number, rightSideLoc: number, leftSideLength: number, rightSideLength: number): void {
        this._masks.push(new RoomPlaneMaskData(leftSideLoc, rightSideLoc, leftSideLength, rightSideLength));
    }

    private getMask(k: number): RoomPlaneMaskData | undefined {
        if (k < 0 || k >= this.maskCount) return undefined;

        return this._masks[k];
    }

    public getMaskLeftSideLoc(k: number): number {
        return this.getMask(k)?.leftSideLoc ?? -1;
    }

    public getMaskRightSideLoc(k: number): number {
        return this.getMask(k)?.rightSideLoc ?? -1;
    }

    public getMaskLeftSideLength(k: number): number {
        return this.getMask(k)?.leftSideLength ?? -1;
    }

    public getMaskRightSideLength(k: number): number {
        return this.getMask(k)?.rightSideLength ?? -1;
    }
}
