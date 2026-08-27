import { type IVector3D, Vector3d } from '@nitrodevco/nitro-api';
import { Point } from 'pixi.js';

type WallSegment = {
    corner: Point;
    direction: number;
    length: number;
    border: boolean;
    leftTurn: boolean;
    hideWall: boolean;
    manuallyLeftCut: boolean;
    manuallyRightCut: boolean;
};

// One traced wall chain: ordered wall runs with their hide/cut state. Direction indexes the vectors below.
export class RoomWallData {
    public static WALL_DIRECTION_VECTORS: IVector3D[] = [
        new Vector3d(1, 0, 0),
        new Vector3d(0, 1, 0),
        new Vector3d(-1, 0, 0),
        new Vector3d(0, -1, 0),
    ];

    public static WALL_NORMAL_VECTORS: IVector3D[] = [
        new Vector3d(0, 1, 0),
        new Vector3d(-1, 0, 0),
        new Vector3d(0, -1, 0),
        new Vector3d(1, 0, 0),
    ];

    private _walls: WallSegment[] = [];

    public addWall(corner: Point, direction: number, length: number, border: boolean, leftTurn: boolean): void {
        // chain tracing can revisit a wall; identical runs are stored once
        const duplicate = this._walls.some(
            (wall) =>
                wall.corner.x === corner.x &&
                wall.corner.y === corner.y &&
                wall.direction === direction &&
                wall.length === length &&
                wall.border === border &&
                wall.leftTurn === leftTurn,
        );

        if (duplicate) return;

        this._walls.push({
            corner,
            direction,
            length,
            border,
            leftTurn,
            hideWall: false,
            manuallyLeftCut: false,
            manuallyRightCut: false,
        });
    }

    public get count(): number {
        return this._walls.length;
    }

    public getCorner(k: number): Point {
        return this._walls[k].corner;
    }

    public getEndPoint(k: number): Point {
        const wall = this._walls[k];
        const direction = RoomWallData.WALL_DIRECTION_VECTORS[wall.direction];

        return new Point(wall.corner.x + direction.x * wall.length, wall.corner.y + direction.y * wall.length);
    }

    public getLength(k: number): number {
        return this._walls[k].length;
    }

    public getDirection(k: number): number {
        return this._walls[k].direction;
    }

    public getBorder(k: number): boolean {
        return this._walls[k].border;
    }

    public getHideWall(k: number): boolean {
        return this._walls[k].hideWall;
    }

    public getLeftTurn(k: number): boolean {
        return this._walls[k].leftTurn;
    }

    public getManuallyLeftCut(k: number): boolean {
        return this._walls[k].manuallyLeftCut;
    }

    public getManuallyRightCut(k: number): boolean {
        return this._walls[k].manuallyRightCut;
    }

    public setHideWall(k: number, hide: boolean): void {
        this._walls[k].hideWall = hide;
    }

    public setLength(k: number, length: number): void {
        const wall = this._walls[k];

        if (length >= wall.length) return;

        wall.length = length;
        wall.manuallyRightCut = true;
    }

    public moveCorner(k: number, offset: number): void {
        const wall = this._walls[k];

        if (offset <= 0 || offset >= wall.length) return;

        const direction = RoomWallData.WALL_DIRECTION_VECTORS[wall.direction];

        wall.corner = new Point(wall.corner.x + offset * direction.x, wall.corner.y + offset * direction.y);
        wall.length = wall.length - offset;
        wall.manuallyLeftCut = true;
    }
}
