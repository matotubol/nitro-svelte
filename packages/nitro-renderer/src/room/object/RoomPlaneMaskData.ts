export class RoomPlaneMaskData {
    constructor(
        private readonly _leftSideLoc: number,
        private readonly _rightSideLoc: number,
        private readonly _leftSideLength: number,
        private readonly _rightSideLength: number,
    ) {}

    public get leftSideLoc(): number {
        return this._leftSideLoc;
    }

    public get rightSideLoc(): number {
        return this._rightSideLoc;
    }

    public get leftSideLength(): number {
        return this._leftSideLength;
    }

    public get rightSideLength(): number {
        return this._rightSideLength;
    }
}
