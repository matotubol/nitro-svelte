// Plain 3D point for avatar geometry data; the algebra the Flash port carried was dead.
export class Vector3D {
    private _x: number;
    private _y: number;
    private _z: number;

    constructor(x: number = 0, y: number = 0, z: number = 0) {
        this._x = x;
        this._y = y;
        this._z = z;
    }

    public toString(): string {
        return `Vector3D: (${this._x},${this._y},${this._z})`;
    }

    public get x(): number {
        return this._x;
    }

    public set x(k: number) {
        this._x = k;
    }

    public get y(): number {
        return this._y;
    }

    public set y(k: number) {
        this._y = k;
    }

    public get z(): number {
        return this._z;
    }

    public set z(k: number) {
        this._z = k;
    }
}
