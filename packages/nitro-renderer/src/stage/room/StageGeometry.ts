import type {
    IRoomGeometry,
    IVector3D,
    RoomGeometryScaleType,
} from '@nitrodevco/nitro-api';
import { Vector3d } from '@nitrodevco/nitro-api';
import { Point } from 'pixi.js';

import type { IsoProjection, IsoVec2, IsoVec3 } from '../coords/IsoProjection';

// IRoomGeometry facade over the room's IsoProjection so the kept visualization/logic
// classes run unmodified. Camera direction is fixed; RoomStage bumps updateId on
// scale/displacement/plan changes (drives visualization + location-memo invalidation).
export class StageGeometry implements IRoomGeometry {
    private _getProjection: () => IsoProjection;
    private _getScale: () => number;
    private _direction = new Vector3d(-135, 30, 0);
    private _location = new Vector3d(11, 11, 5);
    private _updateId = 0;
    private _scratch: IsoVec3 = { x: 0, y: 0, z: 0 };
    private _scratch2: IsoVec2 = { x: 0, y: 0 };

    constructor(getProjection: () => IsoProjection, getScale: () => number) {
        this._getProjection = getProjection;
        this._getScale = getScale;
    }

    public get updateId(): number {
        return this._updateId;
    }

    public increaseUpdateId(): void {
        this._updateId++;
    }

    public get scale(): RoomGeometryScaleType {
        return this._getScale();
    }

    // scale changes go through RoomCamera; a stray setter write must not desync the room
    public set scale(_scale: RoomGeometryScaleType) {}

    public get direction(): IVector3D {
        return this._direction;
    }

    public set direction(_direction: IVector3D) {}

    public get directionAxis(): IVector3D {
        return this._direction;
    }

    public get location(): IVector3D {
        return this._location;
    }

    public get xScale(): number {
        return 1;
    }

    public set xScale(_value: number) {}

    public get yScale(): number {
        return 1;
    }

    public set yScale(_value: number) {}

    public get zScale(): number {
        return 1;
    }

    public set zScale(_value: number) {}

    public getScreenPosition(worldPos: IVector3D): IVector3D {
        this._getProjection().getScreenPosition(
            worldPos.x,
            worldPos.y,
            worldPos.z,
            this._scratch,
        );

        return new Vector3d(this._scratch.x, this._scratch.y, this._scratch.z);
    }

    public getScreenPoint(location: IVector3D): Point {
        this._getProjection().getScreenPosition(
            location.x,
            location.y,
            location.z,
            this._scratch,
        );

        return new Point(this._scratch.x, this._scratch.y);
    }

    public getCoordinatePosition(worldPos: IVector3D): IVector3D {
        this._getProjection().getCoordinatePosition(
            worldPos.x,
            worldPos.y,
            worldPos.z,
            this._scratch,
        );

        return new Vector3d(this._scratch.x, this._scratch.y, this._scratch.z);
    }

    public setDisplacement(location: IVector3D, displacement: IVector3D): void {
        this._getProjection().setDisplacement(
            location.x,
            location.y,
            location.z,
            displacement.x,
            displacement.y,
            displacement.z,
        );

        this._updateId++;
    }

    // RoomLogic plane math runs unchanged against this (M4)
    public getPlanePosition(
        screenPoint: Point,
        planeOrigin: IVector3D,
        planeAxis1: IVector3D,
        planeAxis2: IVector3D,
    ): Point {
        const out = this._getProjection().getPlanePosition(
            screenPoint.x,
            screenPoint.y,
            planeOrigin,
            planeAxis1,
            planeAxis2,
            this._scratch2,
        );

        return new Point(out.x, out.y);
    }

    public setDepthVector(_rotation: IVector3D): void {}

    public adjustLocation(_location: IVector3D, _distance: number): void {}

    public setLocation(_location: IVector3D): void {}

    public performZoom(): void {}

    public performZoomOut(): void {}

    public performZoomIn(): void {}

    public isZoomedIn(): boolean {
        return this._getScale() >= 64;
    }

    public dispose(): void {}
}
