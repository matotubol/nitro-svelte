import type { AvatarFigurePartType, IAssetAvatarBodyPartItem } from '@nitrodevco/nitro-api';

import { Node3D } from './Node3D';
import { Vector3D } from './Vector3D';

export class GeometryItem extends Node3D {
    private readonly _id: AvatarFigurePartType;
    private readonly _radius: number;
    private readonly _normal: Vector3D;
    private readonly _isDoubleSided: boolean;
    private readonly _isDynamic: boolean;

    constructor(item: IAssetAvatarBodyPartItem, dynamic: boolean = false) {
        super(item.x ?? 0, item.y ?? 0, item.z ?? 0);

        this._id = item.id;
        this._radius = item.radius ?? 0;
        this._normal = new Vector3D(item.nx ?? 0, item.ny ?? 0, item.nz ?? 0);
        this._isDoubleSided = item.double ?? false;
        this._isDynamic = dynamic;
    }

    // camera distance once the owning body part is rotated to `angle` degrees around Y
    public depthAtAngle(angle: number, cameraZ: number): number {
        const z = this.rotatedZ(angle);

        return Math.min(Math.abs(((cameraZ - z) - this._radius)), Math.abs(((cameraZ - z) + this._radius)));
    }

    public get id(): AvatarFigurePartType {
        return this._id;
    }

    public get normal(): Vector3D {
        return this._normal;
    }

    public get isDoubleSided(): boolean {
        return this._isDoubleSided;
    }

    public get isDynamic(): boolean {
        return this._isDynamic;
    }

    public override toString(): string {
        return `${this._id}: ${this.location.toString()}`;
    }
}
