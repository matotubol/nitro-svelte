export type WallLocation = {
    wallX: number;
    wallY: number;
    localX: number;
    localY: number;
    direction: string;
};

export type WallPosition = { x: number; y: number; z: number };

// Wire wall-string codec + wall-position resolution, ported from LegacyWallGeometry.
// Wire format: ':w=x,y l=localX,localY dir' where dir is 'l' or 'r'.
export class WallProtocol {
    public static readonly LEFT = 'l';
    public static readonly RIGHT = 'r';

    private _scale = 64;
    private _heightMap: number[][] = [];
    private _width = 0;
    private _height = 0;
    private _floorHeight = 0;

    public static parse(loc: string): WallLocation {
        let wallX = 0;
        let wallY = 0;
        let localX = 0;
        let localY = 0;
        let direction = '';

        if (loc.indexOf(':') === 0) {
            let parts = loc.split(' ');

            if (parts.length >= 3) {
                let widthHeight = parts[0];
                let leftRight = parts[1];

                direction = parts[2];

                if ((widthHeight.length > 3) && (leftRight.length > 2)) {
                    widthHeight = widthHeight.substring(3);
                    leftRight = leftRight.substring(2);
                    parts = widthHeight.split(',');

                    if (parts.length >= 2) {
                        wallX = parseInt(parts[0]);
                        wallY = parseInt(parts[1]);

                        parts = leftRight.split(',');

                        if (parts.length >= 2) {
                            localX = parseInt(parts[0]);
                            localY = parseInt(parts[1]);
                        }
                    }
                }
            }
        }

        return { wallX, wallY, localX, localY, direction };
    }

    public static serialize(wallX: number, wallY: number, localX: number, localY: number, direction: string): string {
        return ':w=' + Math.trunc(wallX) + ',' + Math.trunc(wallY) + ' l=' + Math.trunc(localX) + ',' + Math.trunc(localY) + ' ' + direction;
    }

    public static directionToAngle(direction: string): number {
        return (direction === WallProtocol.RIGHT) ? 180 : 90;
    }

    public initialize(width: number, height: number, floorHeight: number): void {
        if ((width <= this._width) && (height <= this._height)) {
            this._width = width;
            this._height = height;
            this._floorHeight = floorHeight;

            return;
        }

        this._heightMap = [];

        for (let y = 0; y < height; y++) {
            const heights: number[] = [];

            for (let x = 0; x < width; x++) heights.push(0);

            this._heightMap.push(heights);
        }

        this._width = width;
        this._height = height;
        this._floorHeight = floorHeight;
    }

    public get scale(): number {
        return this._scale;
    }

    public set scale(scale: number) {
        this._scale = scale;
    }

    public setHeight(x: number, y: number, height: number): boolean {
        if ((x < 0) || (x >= this._width) || (y < 0) || (y >= this._height)) return false;

        const row = this._heightMap[y];

        if (!row) return false;

        row[x] = height;

        return true;
    }

    public getHeight(x: number, y: number): number {
        if ((x < 0) || (x >= this._width) || (y < 0) || (y >= this._height)) return 0;

        return this._heightMap[y]?.[x] ?? 0;
    }

    // LegacyWallGeometry.getLocation: (0,0) wall coords scan the map edge for the wall anchor
    public resolvePosition(wallX: number, wallY: number, localX: number, localY: number, direction: string): WallPosition {
        if ((wallX === 0) && (wallY === 0)) {
            wallX = this._width;
            wallY = this._height;

            const inset = Math.round(this._scale / 10);

            if (direction === WallProtocol.RIGHT) {
                for (let x = (this._width - 1); x >= 0; x--) {
                    for (let y = 1; y < this._height; y++) {
                        if (this.getHeight(x, y) <= this._floorHeight) {
                            if ((y - 1) < wallY) {
                                wallX = x;
                                wallY = y - 1;
                            }

                            break;
                        }
                    }
                }

                localY = localY + ((this._scale / 4) - (inset / 2));
                localX = localX + (this._scale / 2);
            } else {
                for (let y = (this._height - 1); y >= 0; y--) {
                    for (let x = 1; x < this._width; x++) {
                        if (this.getHeight(x, y) <= this._floorHeight) {
                            if ((x - 1) < wallX) {
                                wallX = x - 1;
                                wallY = y;
                            }

                            break;
                        }
                    }
                }

                localY = localY + ((this._scale / 4) - (inset / 2));
                localX = localX - inset;
            }
        }

        let x = wallX;
        let y = wallY;
        let z = this.getHeight(wallX, wallY);

        if (direction === WallProtocol.RIGHT) {
            x = x + ((localX / (this._scale / 2)) - 0.5);
            y = y + 0.5;
            z = z - ((localY - (localX / 2)) / (this._scale / 2));
        } else {
            y = y + ((((this._scale / 2) - localX) / (this._scale / 2)) - 0.5);
            x = x + 0.5;
            z = z - ((localY - (((this._scale / 2) - localX) / 2)) / (this._scale / 2));
        }

        return { x, y, z };
    }

    public resolveFromString(loc: string): WallPosition {
        const parsed = WallProtocol.parse(loc);

        return this.resolvePosition(parsed.wallX, parsed.wallY, parsed.localX, parsed.localY, parsed.direction);
    }

    // LegacyWallGeometry.getOldLocation: world position + wall angle back to wire components
    public toWallLocation(x: number, y: number, z: number, angle: number): WallLocation | undefined {
        let wallX = 0;
        let wallY = 0;
        let localX = 0;
        let localY = 0;
        let direction = '';
        let height = 0;

        if (angle === 90) {
            wallX = Math.floor(x - 0.5);
            wallY = Math.floor(y + 0.5);
            height = this.getHeight(wallX, wallY);
            localX = (this._scale / 2) - ((y - wallY + 0.5) * (this._scale / 2));
            localY = ((height - z) * (this._scale / 2)) + (((this._scale / 2) - localX) / 2);
            direction = WallProtocol.LEFT;
        } else if (angle === 180) {
            wallX = Math.floor(x + 0.5);
            wallY = Math.floor(y - 0.5);
            height = this.getHeight(wallX, wallY);
            localX = ((x + 0.5) - wallX) * (this._scale / 2);
            localY = ((height - z) * (this._scale / 2)) + (localX / 2);
            direction = WallProtocol.RIGHT;
        } else {
            return undefined;
        }

        return { wallX, wallY, localX, localY, direction };
    }

    public serializeLocation(x: number, y: number, z: number, angle: number): string {
        const location = this.toWallLocation(x, y, z, angle);

        if (!location) return '';

        return WallProtocol.serialize(location.wallX, location.wallY, location.localX, location.localY, location.direction);
    }

    public getFloorAltitude(x: number, y: number): number {
        const height = this.getHeight(x, y);
        const above = height + 1;
        const hasNeighborAbove =
            (Math.trunc(this.getHeight(x - 1, y - 1)) === above) ||
            (Math.trunc(this.getHeight(x, y - 1)) === above) ||
            (Math.trunc(this.getHeight(x + 1, y - 1)) === above) ||
            (Math.trunc(this.getHeight(x - 1, y)) === above) ||
            (Math.trunc(this.getHeight(x + 1, y)) === above) ||
            (Math.trunc(this.getHeight(x - 1, y + 1)) === above) ||
            (Math.trunc(this.getHeight(x, y + 1)) === above) ||
            (Math.trunc(this.getHeight(x + 1, y + 1)) === above);

        return height + (hasNeighborAbove ? 0.5 : 0);
    }

    public isRoomTile(x: number, y: number): boolean {
        return (x >= 0) && (x < this._width) && (y >= 0) && (y < this._height) && (this._heightMap[y][x] >= 0);
    }
}
