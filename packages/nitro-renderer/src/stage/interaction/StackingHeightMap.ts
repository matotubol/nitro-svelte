// one tile's packed short as it arrives from the wire
export type StackingHeightUpdate = { x: number; y: number; height: number };

// wire bit layout of a packed tile short
const HEIGHT_MASK = 0x3fff; // low 14 bits, in 1/256 of a tile
const HEIGHT_UNIT = 0x0100;
const STACKING_BLOCKED = 0x4000;

// The surface furniture is validated against: one tile height + two flags per cell.
// Fed raw shorts by the app (the wire is the app's business, the grid is ours) and
// decoded here once, so every query is three flat-array reads and no bit twiddling.
export class StackingHeightMap {
    private _width = 0;
    private _height = 0;
    private _heights = new Float64Array(0);
    // 0/1 rather than boolean[]: one contiguous buffer, no per-tile boxing
    private _stackingBlocked = new Uint8Array(0);
    private _validTiles = new Uint8Array(0);

    public get width(): number {
        return this._width;
    }

    public get height(): number {
        return this._height;
    }

    public setMap(width: number, height: number, heights: readonly number[]): void {
        const size = width * height;

        this._width = width;
        this._height = height;
        this._heights = new Float64Array(size);
        this._stackingBlocked = new Uint8Array(size);
        this._validTiles = new Uint8Array(size);

        for (let index = 0; index < size; index++) this.decodeInto(index, heights[index]);
    }

    // HeightMapUpdateMessage: sparse per-tile rewrites, silently dropped off-grid
    public applyUpdates(updates: readonly StackingHeightUpdate[]): void {
        for (const update of updates) {
            if ((update.x < 0) || (update.x >= this._width) || (update.y < 0) || (update.y >= this._height)) continue;

            this.decodeInto((update.y * this._width) + update.x, update.height);
        }
    }

    // -1 for "no tile"; an off-grid read wraps onto the next row exactly as the
    // legacy map did, and callers reach it only through validateLocation's bounds test
    public getTileHeight(x: number, y: number): number {
        return this._heights[(y * this._width) + x] ?? -1;
    }

    // Can a sizeX*sizeY footprint sit at (x,y)? Tiles the object already covers at
    // (prevX,prevY) are skipped, so a rotation in place only tests the tiles it gains.
    public validateLocation(
        x: number,
        y: number,
        sizeX: number,
        sizeY: number,
        prevX: number,
        prevY: number,
        prevSizeX: number,
        prevSizeY: number,
        alwaysStackable: boolean,
        height: number = -1,
    ): boolean {
        const mapWidth = this._width;
        const mapHeight = this._height;

        if (!((x >= 0) && (x < mapWidth) && (y >= 0) && (y < mapHeight))) return false;
        if (!((x + sizeX - 1 >= 0) && (x + sizeX - 1 < mapWidth) && (y + sizeY - 1 >= 0) && (y + sizeY - 1 < mapHeight))) return false;

        if ((prevX < 0) || (prevX >= mapWidth)) prevX = 0;
        if ((prevY < 0) || (prevY >= mapHeight)) prevY = 0;

        prevSizeX = Math.min(prevSizeX, mapWidth - prevX);
        prevSizeY = Math.min(prevSizeY, mapHeight - prevY);

        // no explicit height given: level with whatever the anchor tile sits at
        if (height === -1) height = this._heights[(y * mapWidth) + x];

        for (let tileY = y; tileY < (y + sizeY); tileY++) {
            for (let tileX = x; tileX < (x + sizeX); tileX++) {
                if ((tileX >= prevX) && (tileX < (prevX + prevSizeX)) && (tileY >= prevY) && (tileY < (prevY + prevSizeY))) continue;

                const index = (tileY * mapWidth) + tileX;

                // stackable furni only needs floor under it; everything else needs a
                // free, level tile — 0.01 absorbs the 1/256 quantization of the wire
                if (alwaysStackable) {
                    if (!this._validTiles[index]) return false;
                } else if (this._stackingBlocked[index] || !this._validTiles[index] || (Math.abs(this._heights[index] - height) > 0.01)) {
                    return false;
                }
            }
        }

        return true;
    }

    private decodeInto(index: number, raw: number): void {
        this._heights[index] = (raw < 0) ? -1 : ((raw & HEIGHT_MASK) / HEIGHT_UNIT);
        this._stackingBlocked[index] = (raw & STACKING_BLOCKED) ? 1 : 0;
        this._validTiles[index] = (raw >= 0) ? 1 : 0;
    }
}
