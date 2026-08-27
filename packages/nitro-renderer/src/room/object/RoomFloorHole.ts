export class RoomFloorHole {
    constructor(
        private readonly _x: number,
        private readonly _y: number,
        private readonly _width: number,
        private readonly _height: number,
    ) {}

    public get x(): number {
        return this._x;
    }

    public get y(): number {
        return this._y;
    }

    public get width(): number {
        return this._width;
    }

    public get height(): number {
        return this._height;
    }
}
