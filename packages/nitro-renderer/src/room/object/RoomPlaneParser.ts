import { type IVector3D, Vector3d } from '@nitrodevco/nitro-api';
import { Point } from 'pixi.js';

import { PlaneKind } from './PlaneKind';
import { RoomFloorHole } from './RoomFloorHole';
import { RoomMapData } from './RoomMapData';
import { RoomPlaneData } from './RoomPlaneData';
import { RoomWallData } from './RoomWallData';

// Tile-map -> plane-geometry solver. Pipeline: parse grid -> trace + clip wall chains ->
// emit wall planes -> expand floor grid 4x (stair bevels) -> greedy-merge floor rects -> emit floor planes.
export class RoomPlaneParser {
    public static TILE_BLOCKED: number = -110;
    public static TILE_HOLE: number = -100;
    private static FLOOR_THICKNESS: number = 0.25;
    private static WALL_THICKNESS: number = 0.25;
    private static MAX_WALL_ADDITIONAL_HEIGHT: number = 20;

    private _tileMatrix: number[][] = [];
    private _tileMatrixOriginal: number[][] = [];
    private _width: number = 0;
    private _height: number = 0;
    private _planes: RoomPlaneData[] = [];
    private _highlights: RoomPlaneData[] = [];
    private _fixedWallHeight: number = -1;
    private _floorHoles: Map<number, RoomFloorHole> = new Map();
    private _floorHolesInverted: Map<number, RoomFloorHole> = new Map();
    private _floorHoleMatrix: boolean[][] = [];
    private floorTiles: number[][] = [];

    private _minX: number = 0;
    private _maxX: number = 0;
    private _minY: number = 0;
    private _maxY: number = 0;
    private _wallHeight: number = 3.6;
    private _wallThicknessMultiplier: number = 1;
    private _floorThicknessMultiplier: number = 1;
    private _floorHeight: number = 0;

    public dispose(): void {
        this._planes = [];
        this._tileMatrix = [];
        this._tileMatrixOriginal = [];
        this._floorHoleMatrix = [];

        this._floorHoles.clear();
        this._floorHolesInverted.clear();
    }

    public reset(): void {
        this._planes = [];
        this._tileMatrix = [];
        this._tileMatrixOriginal = [];
        this._width = 0;
        this._height = 0;
        this._minX = 0;
        this._maxX = 0;
        this._minY = 0;
        this._maxY = 0;
        this._floorHeight = 0;
        this._floorHoleMatrix = [];
    }

    public initializeTileMap(width: number, height: number): boolean {
        if (width < 0) width = 0;
        if (height < 0) height = 0;

        this._tileMatrix = [];
        this._tileMatrixOriginal = [];
        this._floorHoleMatrix = [];

        for (let y = 0; y < height; y++) {
            this._tileMatrix.push(
                new Array<number>(width).fill(RoomPlaneParser.TILE_BLOCKED),
            );
            this._tileMatrixOriginal.push(
                new Array<number>(width).fill(RoomPlaneParser.TILE_BLOCKED),
            );
            this._floorHoleMatrix.push(new Array<boolean>(width).fill(false));
        }

        this._width = width;
        this._height = height;
        this._minX = this._width;
        this._maxX = -1;
        this._minY = this._height;
        this._maxY = -1;

        return true;
    }

    public setTileHeight(x: number, y: number, height: number): boolean {
        if (x < 0 || x >= this._width || y < 0 || y >= this._height) return false;

        this._tileMatrix[y][x] = height;

        if (height >= 0) {
            if (x < this._minX) this._minX = x;
            if (x > this._maxX) this._maxX = x;
            if (y < this._minY) this._minY = y;
            if (y > this._maxY) this._maxY = y;

            return true;
        }

        // blocking an edge tile shrinks the bounds when its row/column holds no other floor
        if (x === this._minX || x === this._maxX) {
            let hasFloor = false;

            // legacy quirk: raw heights, exclusive maxY — the maxY row itself is never scanned
            for (let scanY = this._minY; scanY < this._maxY; scanY++) {
                if (this.getTileHeightInternal(x, scanY) >= 0) {
                    hasFloor = true;
                    break;
                }
            }

            if (!hasFloor) {
                if (x === this._minX) this._minX++;
                if (x === this._maxX) this._maxX--;
            }
        }

        if (y === this._minY || y === this._maxY) {
            let hasFloor = false;

            // legacy quirk: uses getTileHeight (abs), so blocked (-110) reads as 110 and counts as
            // floor — this Y-shrink effectively never fires when the scan range is non-empty
            for (let scanX = this._minX; scanX < this._maxX; scanX++) {
                if (this.getTileHeight(scanX, y) >= 0) {
                    hasFloor = true;
                    break;
                }
            }

            if (!hasFloor) {
                if (y === this._minY) this._minY++;
                if (y === this._maxY) this._maxY--;
            }
        }

        return true;
    }

    public getTileHeight(x: number, y: number): number {
        if (x < 0 || x >= this._width || y < 0 || y >= this._height)
            return RoomPlaneParser.TILE_BLOCKED;

        // abs: after wall creation, blocked tiles hold -(wallTop) and read back as the wall top height
        return Math.abs(this._tileMatrix[y][x] ?? 0);
    }

    public initializeFromTileData(k: number = -1): boolean {
        this._fixedWallHeight = k;

        this._tileMatrixOriginal = this._tileMatrix.map(row => row.slice());

        // entrance detection sees pre-hole heights; holes stamp afterwards
        const entranceTile = RoomPlaneParser.findEntranceTile(this._tileMatrix);

        for (let y = 0; y < this._height; y++) {
            for (let x = 0; x < this._width; x++) {
                if (this._floorHoleMatrix[y][x])
                    this.setTileHeight(x, y, RoomPlaneParser.TILE_HOLE);
            }
        }

        return this.initialize(entranceTile);
    }

    public initializeHighlightArea(
        x: number,
        y: number,
        width: number,
        height: number,
    ): void {
        this.clearHighlightArea();
        this.extractPlanes(this.floorTiles, x * 4, y * 4, width * 4, height * 4, true);
    }

    public clearHighlightArea(): number {
        // highlight planes are always the appended tail of _planes
        const count = this._highlights.length;

        this._planes = this._planes.slice(0, this._planes.length - count);
        this._highlights.length = 0;

        return count;
    }

    public initializeFromMapData(data: RoomMapData): boolean {
        if (!data) return false;

        this.reset();
        this.resetFloorHoles();
        this.initializeTileMap(data.width, data.height);

        if (data.tileMap) {
            for (let y = 0; y < data.tileMap.length; y++) {
                const row = data.tileMap[y];

                if (!row) continue;

                for (let x = 0; x < row.length; x++) {
                    const column = row[x];

                    if (column) this.setTileHeight(x, y, column.height);
                }
            }
        }

        if (data.holeMap && data.holeMap.length) {
            // legacy quirk: the old index loop hung forever on a falsy holeMap entry; skip instead
            for (const hole of data.holeMap) {
                if (!hole) continue;

                this.addFloorHole(
                    hole.id,
                    hole.x,
                    hole.y,
                    hole.width,
                    hole.height,
                    hole.invert,
                );
            }

            this.initializeHoleMap();
        }

        this.wallHeight = data.wallHeight;
        this.initializeFromTileData(data.fixedWallsHeight);

        return true;
    }

    public isPlaneTemporaryHighlighter(planeId: number): boolean {
        if (planeId < 0 || planeId >= this.planeCount) return false;

        const plane = this._planes[planeId];

        if (plane == null) return false;

        return this._highlights.includes(plane);
    }

    public getMapData(): RoomMapData {
        const data = new RoomMapData();

        data.width = this._width;
        data.height = this._height;
        data.wallHeight = this._wallHeight;
        data.fixedWallsHeight = this._fixedWallHeight;
        data.dimensions.minX = this.minX;
        data.dimensions.maxX = this.maxX;
        data.dimensions.minY = this.minY;
        data.dimensions.maxY = this.maxY;

        for (let y = 0; y < this._height; y++) {
            const matrixRow = this._tileMatrixOriginal[y];
            const tileRow: { height: number }[] = [];

            for (let x = 0; x < this._width; x++)
                tileRow.push({ height: matrixRow[x] });

            data.tileMap.push(tileRow);
        }

        for (const [holeId, hole] of this._floorHoles.entries()) {
            if (!hole) continue;

            data.holeMap.push({
                id: holeId,
                x: hole.x,
                y: hole.y,
                width: hole.width,
                height: hole.height,
                invert: false,
            });
        }

        for (const [holeId, hole] of this._floorHolesInverted.entries()) {
            if (!hole) continue;

            data.holeMap.push({
                id: holeId,
                x: hole.x,
                y: hole.y,
                width: hole.width,
                height: hole.height,
                invert: true,
            });
        }

        return data;
    }

    public getPlaneLocation(id: number): IVector3D | undefined {
        return this._planes[id]?.loc;
    }

    public getPlaneNormal(id: number): IVector3D | undefined {
        return this._planes[id]?.normal;
    }

    public getPlaneLeftSide(id: number): IVector3D | undefined {
        return this._planes[id]?.leftSide;
    }

    public getPlaneRightSide(id: number): IVector3D | undefined {
        return this._planes[id]?.rightSide;
    }

    public getPlaneNormalDirection(id: number): IVector3D | undefined {
        return this._planes[id]?.normalDirection;
    }

    public getPlaneSecondaryNormals(id: number): IVector3D[] {
        const plane = this._planes[id];

        if (!plane) return [];

        const normals: IVector3D[] = [];

        for (let i = 0; i < plane.secondaryNormalCount; i++)
            normals.push(plane.getSecondaryNormal(i));

        return normals;
    }

    public getPlaneType(id: number): number {
        return this._planes[id]?.type ?? PlaneKind.UNDEFINED;
    }

    public getPlaneMaskCount(id: number): number {
        return this._planes[id]?.maskCount ?? 0;
    }

    public getPlaneMaskLeftSideLoc(id: number, maskId: number): number {
        return this._planes[id]?.getMaskLeftSideLoc(maskId) ?? -1;
    }

    public getPlaneMaskRightSideLoc(id: number, maskId: number): number {
        return this._planes[id]?.getMaskRightSideLoc(maskId) ?? -1;
    }

    public getPlaneMaskLeftSideLength(id: number, maskId: number): number {
        return this._planes[id]?.getMaskLeftSideLength(maskId) ?? -1;
    }

    public getPlaneMaskRightSideLength(id: number, maskId: number): number {
        return this._planes[id]?.getMaskRightSideLength(maskId) ?? -1;
    }

    public addFloorHole(
        id: number,
        x: number,
        y: number,
        width: number,
        height: number,
        inverted: boolean = false,
    ): void {
        this.removeFloorHole(id);

        const hole = new RoomFloorHole(x, y, width, height);

        if (inverted) this._floorHolesInverted.set(id, hole);
        else this._floorHoles.set(id, hole);
    }

    public removeFloorHole(id: number): void {
        this._floorHoles.delete(id);
        this._floorHolesInverted.delete(id);
    }

    public resetFloorHoles(): void {
        this._floorHoles.clear();
        this._floorHolesInverted.clear();
    }

    private getTileHeightInternal(x: number, y: number): number {
        if (x < 0 || x >= this._width || y < 0 || y >= this._height)
            return RoomPlaneParser.TILE_BLOCKED;

        return this._tileMatrix[y][x];
    }

    private initialize(entranceTile: Point | undefined): boolean {
        let entranceHeight = 0;

        // the entrance tile is blocked while walls and floors are built, then re-added as its own plane
        if (entranceTile) {
            entranceHeight = this.getTileHeight(entranceTile.x, entranceTile.y);

            this.setTileHeight(
                entranceTile.x,
                entranceTile.y,
                RoomPlaneParser.TILE_BLOCKED,
            );
        }

        this._floorHeight = RoomPlaneParser.getFloorHeight(this._tileMatrix);

        this.createWallPlanes();

        const grid: number[][] = this._tileMatrix.map(row => row.concat());

        RoomPlaneParser.padHeightMap(grid);
        RoomPlaneParser.markStairBevels(grid);
        RoomPlaneParser.unpadHeightMap(grid);

        this.floorTiles = RoomPlaneParser.expandFloorGrid(grid);

        this.extractPlanes(this.floorTiles);

        if (entranceTile != null) {
            this.setTileHeight(entranceTile.x, entranceTile.y, entranceHeight);
            this.addFloor(
                new Vector3d(
                    entranceTile.x + 0.5,
                    entranceTile.y + 0.5,
                    entranceHeight,
                ),
                new Vector3d(-1, 0, 0),
                new Vector3d(0, -1, 0),
                false,
                false,
                false,
                false,
            );
        }

        return true;
    }

    // Walks one wall run from `corner` in wall direction `direction`. Ends either where the scan row
    // hits floor (outer corner: returns the last covered tile) or where the flanking floor stops
    // (inner corner: returns the first tile of the next run). Hole-aware runs treat holes as floor edge.
    private scanWallRun(
        corner: Point,
        direction: number,
        holeAware: boolean,
    ): Point | undefined {
        const threshold = holeAware
            ? RoomPlaneParser.TILE_HOLE
            : RoomPlaneParser.TILE_BLOCKED;
        const step = RoomWallData.WALL_DIRECTION_VECTORS[direction];
        const flank = RoomWallData.WALL_NORMAL_VECTORS[direction];

        for (let length = 1; length < 1000; length++) {
            const probeX = corner.x + length * step.x;
            const probeY = corner.y + length * step.y;

            if (this.getTileHeightInternal(probeX, probeY) > threshold)
                return new Point(probeX - step.x, probeY - step.y);
            if (
                this.getTileHeightInternal(probeX + flank.x, probeY + flank.y) <=
                threshold
            )
                return new Point(probeX + flank.x, probeY + flank.y);
        }

        return undefined;
    }

    // Traces the closed wall chain around the floor area, starting from the top-left wall tile.
    private traceWallChain(start: Point, holeAware: boolean): RoomWallData | undefined {
        const wallData = new RoomWallData();

        let direction = 0;
        let corner = new Point(start.x, start.y);
        let guard = 0;

        while (guard++ < 1000) {
            const border =
                corner.x < this.minX ||
                corner.x > this.maxX ||
                corner.y < this.minY ||
                corner.y > this.maxY;

            const end = this.scanWallRun(corner, direction, holeAware);

            if (end === undefined) return undefined;

            const runDirection = direction;

            let length = Math.abs(end.x - corner.x) + Math.abs(end.y - corner.y);
            let leftTurn = false;

            if (corner.x === end.x || corner.y === end.y) {
                // outer corner: run stayed on its row/column, next wall turns left (counter-clockwise)
                direction = (direction - 1 + 4) % 4;
                length = length + 1;
                leftTurn = true;
            } else {
                // inner corner: run stepped onto the flanking row, next wall turns right
                direction = (direction + 1) % 4;
                length--;
            }

            wallData.addWall(corner, runDirection, length, border, leftTurn);

            if (
                end.x === start.x &&
                end.y === start.y &&
                (end.x !== corner.x || end.y !== corner.y)
            )
                break;

            corner = end;
        }

        if (wallData.count === 0) return undefined;

        return wallData;
    }

    // A chain segment (between border walls) whose net left-turn count ever exceeds 1 wraps around a
    // free-standing peninsula; those walls would face the viewer from behind, so hide the whole segment.
    private hidePeninsulaWallChains(walls: RoomWallData): void {
        const count = walls.count;

        let index = 0;

        while (index < count) {
            const segmentStart = index;

            let segmentEnd = index;
            let netLeftTurns = 0;
            let isPeninsula = false;

            while (index < count && !walls.getBorder(index)) {
                if (walls.getLeftTurn(index)) netLeftTurns++;
                else if (netLeftTurns > 0) netLeftTurns--;

                if (netLeftTurns > 1) isPeninsula = true;

                segmentEnd = index;
                index++;
            }

            if (isPeninsula) {
                for (let i = segmentStart; i <= segmentEnd; i++)
                    walls.setHideWall(i, true);
            }

            index++;
        }
    }

    // Trims or hides walls whose behind-the-wall tiles are floor holes: leading hole tiles move the
    // corner forward, a trailing hole run truncates the length, an all-hole wall disappears.
    private clipWallsAtHoles(walls: RoomWallData): void {
        for (let index = 0; index < walls.count; index++) {
            if (walls.getHideWall(index)) continue;

            const corner = walls.getCorner(index);
            const direction = walls.getDirection(index);
            const length = walls.getLength(index);
            const step = RoomWallData.WALL_DIRECTION_VECTORS[direction];
            const behind = RoomWallData.WALL_NORMAL_VECTORS[direction];

            let leadingHoles = 0;

            for (let i = 0; i < length; i++) {
                const tile = this.getTileHeightInternal(
                    corner.x + i * step.x - behind.x,
                    corner.y + i * step.y - behind.y,
                );

                if (tile === RoomPlaneParser.TILE_HOLE) {
                    if (i > 0 && leadingHoles === 0) {
                        walls.setLength(index, i);
                        break;
                    }

                    leadingHoles++;
                } else if (leadingHoles > 0) {
                    walls.moveCorner(index, leadingHoles);
                    break;
                }
            }

            if (leadingHoles === length) walls.setHideWall(index, true);
        }
    }

    // Finds the wall in `original` whose span contains the [start, end] segment on the same axis line.
    private findOriginalWallIndex(
        start: Point,
        end: Point,
        original: RoomWallData,
    ): number {
        const minY = Math.min(start.y, end.y);
        const maxY = Math.max(start.y, end.y);
        const minX = Math.min(start.x, end.x);
        const maxX = Math.max(start.x, end.x);

        for (let index = 0; index < original.count; index++) {
            const corner = original.getCorner(index);
            const endPoint = original.getEndPoint(index);

            if (start.x === end.x) {
                if (corner.x === start.x && endPoint.x === start.x) {
                    const spanMin = Math.min(corner.y, endPoint.y);
                    const spanMax = Math.max(corner.y, endPoint.y);

                    if (spanMin <= minY && maxY <= spanMax) return index;
                }
            } else if (start.y === end.y) {
                if (corner.y === start.y && endPoint.y === start.y) {
                    const spanMin = Math.min(corner.x, endPoint.x);
                    const spanMax = Math.max(corner.x, endPoint.x);

                    if (spanMin <= minX && maxX <= spanMax) return index;
                }
            }
        }

        return -1;
    }

    // Walls of the hole-aware chain inherit hiding from the matching original-chain wall;
    // walls with no original counterpart (hole borders) are hidden outright.
    private hideOriginallyHiddenWalls(
        walls: RoomWallData,
        original: RoomWallData,
    ): void {
        for (let index = 0; index < walls.count; index++) {
            if (walls.getHideWall(index)) continue;

            const corner = walls.getCorner(index);
            const step = RoomWallData.WALL_DIRECTION_VECTORS[walls.getDirection(index)];
            const length = walls.getLength(index);
            const end = new Point(
                corner.x + step.x * length,
                corner.y + step.y * length,
            );
            const originalIndex = this.findOriginalWallIndex(corner, end, original);

            if (originalIndex >= 0) {
                if (original.getHideWall(originalIndex)) walls.setHideWall(index, true);
            } else {
                walls.setHideWall(index, true);
            }
        }
    }

    private checkWallHiding(walls: RoomWallData, original: RoomWallData): void {
        this.hidePeninsulaWallChains(original);
        this.clipWallsAtHoles(walls);
        this.hideOriginallyHiddenWalls(walls, original);
    }

    private addWalls(walls: RoomWallData, original: RoomWallData): void {
        const count = walls.count;
        const originalCount = original.count;

        for (let index = 0; index < count; index++) {
            if (walls.getHideWall(index)) continue;

            const corner = walls.getCorner(index);
            const direction = walls.getDirection(index);
            const length = walls.getLength(index);
            const step = RoomWallData.WALL_DIRECTION_VECTORS[direction];
            const normal = RoomWallData.WALL_NORMAL_VECTORS[direction];

            // wall base sits at the lowest adjacent floor tile
            let minFloorHeight = -1;

            for (let i = 0; i < length; i++) {
                const tile = this.getTileHeightInternal(
                    corner.x + i * step.x + normal.x,
                    corner.y + i * step.y + normal.y,
                );

                if (tile >= 0 && (tile < minFloorHeight || minFloorHeight < 0))
                    minFloorHeight = tile;
            }

            let loc = new Vector3d(corner.x, corner.y, minFloorHeight);

            loc = Vector3d.sum(loc, Vector3d.product(normal, 0.5));
            loc = Vector3d.sum(loc, Vector3d.product(step, -0.5));

            const wallHeight =
                this.wallHeight +
                Math.min(RoomPlaneParser.MAX_WALL_ADDITIONAL_HEIGHT, this.floorHeight) -
                minFloorHeight;
            const leftSide = Vector3d.product(step, -length);
            const rightSide = new Vector3d(0, 0, wallHeight);

            loc = Vector3d.dif(loc, leftSide);

            // neighbor directions come from the original chain when this wall lies on it
            const originalIndex = this.findOriginalWallIndex(
                corner,
                walls.getEndPoint(index),
                original,
            );

            let nextDirection = 0;
            let prevDirection = 0;

            if (originalIndex >= 0) {
                nextDirection = original.getDirection(
                    (originalIndex + 1) % originalCount,
                );
                prevDirection = original.getDirection(
                    (originalIndex - 1 + originalCount) % originalCount,
                );
            } else {
                nextDirection = walls.getDirection((index + 1) % count);
                prevDirection = walls.getDirection((index - 1 + count) % count);
            }

            // an adjacent right-turning wall contributes its normal for corner shading
            let secondaryNormal: IVector3D | undefined = undefined;

            if ((nextDirection - direction + 4) % 4 === 3) {
                secondaryNormal = RoomWallData.WALL_NORMAL_VECTORS[nextDirection];
            } else if ((direction - prevDirection + 4) % 4 === 3) {
                secondaryNormal = RoomWallData.WALL_NORMAL_VECTORS[prevDirection];
            }

            this.addWall(
                loc,
                leftSide,
                rightSide,
                secondaryNormal,
                !walls.getLeftTurn((index - 1 + count) % count) ||
                    walls.getManuallyLeftCut(index),
                !walls.getLeftTurn(index) || walls.getManuallyRightCut(index),
                !walls.getHideWall((index + 1) % count),
            );
        }
    }

    private createWallPlanes(): boolean {
        const tileMatrix = this._tileMatrix;

        if (tileMatrix.length === 0) return false;

        for (const row of tileMatrix) {
            if (row == null || row.length === 0) return false;
        }

        const clampedFloorHeight = Math.min(
            RoomPlaneParser.MAX_WALL_ADDITIONAL_HEIGHT,
            this._fixedWallHeight !== -1
                ? this._fixedWallHeight
                : RoomPlaneParser.getFloorHeight(tileMatrix),
        );

        // wall walk starts on the blocked tile just above the first floor tile in the minX column
        const minX = this.minX;

        let minY = this.minY;

        while (minY <= this.maxY) {
            if (this.getTileHeightInternal(minX, minY) > RoomPlaneParser.TILE_HOLE) {
                minY--;
                break;
            }

            minY++;
        }

        if (minY > this.maxY) return false;

        const start = new Point(minX, minY);
        const holeAwareChain = this.traceWallChain(start, true);
        const originalChain = this.traceWallChain(start, false);

        if (holeAwareChain && originalChain) {
            this.checkWallHiding(holeAwareChain, originalChain);
            this.addWalls(holeAwareChain, originalChain);
        }

        // stamp non-floor tiles with -(wall top) so getTileHeight reports the wall height there
        for (let y = 0; y < this.tileMapHeight; y++) {
            for (let x = 0; x < this.tileMapWidth; x++) {
                if (this.getTileHeightInternal(x, y) < 0) {
                    this.setTileHeight(x, y, -(clampedFloorHeight + this.wallHeight));
                }
            }
        }

        return true;
    }

    private addWall(
        loc: IVector3D,
        leftSide: IVector3D,
        rightSide: IVector3D,
        secondaryNormal: IVector3D | undefined,
        addLeftCap: boolean,
        addRightCap: boolean,
        nextWallVisible: boolean,
    ): void {
        this.addPlane(PlaneKind.WALL, loc, leftSide, rightSide, [secondaryNormal!]);
        this.addPlane(PlaneKind.LANDSCAPE, loc, leftSide, rightSide, [
            secondaryNormal!,
        ]);

        const wallThickness =
            RoomPlaneParser.WALL_THICKNESS * this._wallThicknessMultiplier;
        const floorThickness =
            RoomPlaneParser.FLOOR_THICKNESS * this._floorThicknessMultiplier;
        const normal = Vector3d.crossProduct(leftSide, rightSide);
        const thicknessSide = Vector3d.product(
            normal,
            (1 / normal.length) * -wallThickness,
        );

        // top edge strip along the wall
        this.addPlane(
            PlaneKind.WALL,
            Vector3d.sum(loc, rightSide),
            leftSide,
            thicknessSide,
            [normal, secondaryNormal!],
        );

        // cap at the wall's far (left) end, extended down past the floor slab
        if (addLeftCap)
            this.addPlane(
                PlaneKind.WALL,
                Vector3d.sum(Vector3d.sum(loc, leftSide), rightSide),
                Vector3d.product(
                    rightSide,
                    -(rightSide.length + floorThickness) / rightSide.length,
                ),
                thicknessSide,
                [normal, secondaryNormal!],
            );

        if (addRightCap) {
            // cap at the wall's near (right) end
            this.addPlane(
                PlaneKind.WALL,
                Vector3d.sum(
                    loc,
                    Vector3d.product(rightSide, -floorThickness / rightSide.length),
                ),
                Vector3d.product(
                    rightSide,
                    (rightSide.length + floorThickness) / rightSide.length,
                ),
                thicknessSide,
                [normal, secondaryNormal!],
            );

            // corner sliver bridging to the next wall when it stays visible
            if (nextWallVisible) {
                const cornerSide = Vector3d.product(
                    leftSide,
                    wallThickness / leftSide.length,
                );

                this.addPlane(
                    PlaneKind.WALL,
                    Vector3d.sum(
                        Vector3d.sum(loc, rightSide),
                        Vector3d.product(cornerSide, -1),
                    ),
                    cornerSide,
                    thicknessSide,
                    [normal, leftSide, secondaryNormal!],
                );
            }
        }
    }

    private addFloor(
        loc: IVector3D,
        leftSide: IVector3D,
        rightSide: IVector3D,
        hasRightEdge: boolean,
        hasLeftEdge: boolean,
        hasBottomEdge: boolean,
        hasTopEdge: boolean,
        highlight: boolean = false,
    ): void {
        const plane = this.addPlane(
            PlaneKind.FLOOR,
            loc,
            leftSide,
            rightSide,
            [],
            highlight,
        );

        if (!plane) return;

        // skirt planes: floor-thickness strips along each exposed rectangle edge
        const floorThickness =
            RoomPlaneParser.FLOOR_THICKNESS * this._floorThicknessMultiplier;
        const thicknessSide = new Vector3d(0, 0, floorThickness);
        const skirtLoc = Vector3d.dif(loc, thicknessSide);

        if (hasBottomEdge)
            this.addPlane(
                PlaneKind.FLOOR,
                skirtLoc,
                leftSide,
                thicknessSide,
                [],
                highlight,
            );

        if (hasTopEdge)
            this.addPlane(
                PlaneKind.FLOOR,
                Vector3d.sum(skirtLoc, Vector3d.sum(leftSide, rightSide)),
                Vector3d.product(leftSide, -1),
                thicknessSide,
                [],
                highlight,
            );

        if (hasRightEdge)
            this.addPlane(
                PlaneKind.FLOOR,
                Vector3d.sum(skirtLoc, rightSide),
                Vector3d.product(rightSide, -1),
                thicknessSide,
                [],
                highlight,
            );

        if (hasLeftEdge)
            this.addPlane(
                PlaneKind.FLOOR,
                Vector3d.sum(skirtLoc, leftSide),
                rightSide,
                thicknessSide,
                [],
                highlight,
            );
    }

    private addPlane(
        type: number,
        loc: IVector3D,
        leftSide: IVector3D,
        rightSide: IVector3D,
        secondaryNormals: IVector3D[],
        highlight: boolean = false,
    ): RoomPlaneData | undefined {
        // negated positive-check so NaN lengths also reject the plane
        if (!(leftSide.length > 0 && rightSide.length > 0)) return undefined;

        const plane = new RoomPlaneData(
            type,
            loc,
            leftSide,
            rightSide,
            secondaryNormals,
        );

        this._planes.push(plane);

        if (highlight) this._highlights.push(plane);

        return plane;
    }

    private initializeHoleMap(): void {
        // with inverted holes present, everything starts as hole and inverted rects punch floor back in
        const defaultValue = this._floorHolesInverted.size > 0;

        for (let y = 0; y < this._height; y++) {
            const row = this._floorHoleMatrix[y];

            for (let x = 0; x < this._width; x++) row[x] = defaultValue;
        }

        for (const hole of this._floorHolesInverted.values())
            this.stampHole(hole, true);
        for (const hole of this._floorHoles.values()) this.stampHole(hole);
    }

    private stampHole(hole: RoomFloorHole, inverted: boolean = false): void {
        if (hole == null) return;

        const left = Math.max(hole.x, 0);
        const right = Math.min(hole.x + hole.width - 1, this._width - 1);
        const top = Math.max(hole.y, 0);
        const bottom = Math.min(hole.y + hole.height - 1, this._height - 1);

        for (let y = top; y <= bottom; y++) {
            const row = this._floorHoleMatrix[y];

            for (let x = left; x <= right; x++) row[x] = !inverted;
        }
    }

    // Greedy rectangle decomposition of the 4x-expanded floor grid. Each rectangle grows right, then
    // down, while its edge pattern stays consistent, and is emitted as one floor plane with edge flags.
    private extractPlanes(
        grid: number[][],
        offsetX: number = 0,
        offsetY: number = 0,
        clipWidth: number = -1,
        clipHeight: number = -1,
        highlight: boolean = false,
    ): void {
        const rowCount = grid.length;
        const colCount = grid[0].length;
        const endRow =
            clipHeight === -1 ? rowCount : Math.min(rowCount, offsetY + clipHeight);
        const endCol =
            clipWidth === -1 ? colCount : Math.min(colCount, offsetX + clipWidth);
        const visited: boolean[][] = [];

        for (let y = 0; y < endRow; y++) visited[y] = [];

        for (let y = offsetY; y < endRow; y++) {
            for (let x = offsetX; x < endCol; x++) {
                const value = grid[y][x];

                if (value < 0 || visited[y][x]) continue;

                const hasLeftEdge = x === 0 || grid[y][x - 1] !== value;
                const hasTopEdge = y === 0 || grid[y - 1][x] !== value;

                // grow right while the cell matches and the row above stays consistent with hasTopEdge
                let rectEndX = x + 1;

                while (rectEndX < endCol) {
                    if (
                        grid[y][rectEndX] !== value ||
                        visited[y][rectEndX] ||
                        (y > 0 && (grid[y - 1][rectEndX] === value) === hasTopEdge)
                    )
                        break;

                    rectEndX++;
                }

                let hasRightEdge = rectEndX === colCount || grid[y][rectEndX] !== value;
                let hasBottomEdge = false;
                let stop = false;

                // grow down while the flanking columns stay consistent and the full row still matches
                let rectEndY = y + 1;

                while (rectEndY <= endRow && !stop) {
                    hasBottomEdge =
                        rectEndY === rowCount || grid[rectEndY][x] !== value;
                    stop =
                        rectEndY === endRow ||
                        hasBottomEdge ||
                        (x > 0 && (grid[rectEndY][x - 1] === value) === hasLeftEdge) ||
                        (rectEndX < colCount &&
                            (grid[rectEndY][rectEndX] === value) === hasRightEdge);

                    if (rectEndY === rowCount) break;

                    // an inconsistent cell mid-row also narrows the rectangle to that column
                    for (let col = x; col < rectEndX; col++) {
                        if ((grid[rectEndY][col] === value) === hasBottomEdge) {
                            stop = true;
                            rectEndX = col;
                            break;
                        }
                    }

                    if (stop) break;

                    rectEndY++;
                }

                if (!hasBottomEdge) hasBottomEdge = rectEndY === rowCount;

                // right edge may have moved when the rectangle narrowed
                hasRightEdge = rectEndX === colCount || grid[y][rectEndX] !== value;

                for (let markY = y; markY < rectEndY; markY++) {
                    for (let markX = x; markX < rectEndX; markX++)
                        visited[markY][markX] = true;
                }

                // back to room units: grid is 4x, tile centers carry a -0.5 offset
                const worldX = x / 4 - 0.5;
                const worldY = y / 4 - 0.5;
                const sizeX = (rectEndX - x) / 4;
                const sizeY = (rectEndY - y) / 4;

                this.addFloor(
                    new Vector3d(worldX + sizeX, worldY + sizeY, value / 4),
                    new Vector3d(-sizeX, 0, 0),
                    new Vector3d(0, -sizeY, 0),
                    hasRightEdge,
                    hasLeftEdge,
                    hasBottomEdge,
                    hasTopEdge,
                    highlight,
                );
            }
        }
    }

    public get minX(): number {
        return this._minX;
    }

    public get maxX(): number {
        return this._maxX;
    }

    public get minY(): number {
        return this._minY;
    }

    public get maxY(): number {
        return this._maxY;
    }

    public get wallHeight(): number {
        // fixed wall height always adds the 3.6 default, ignoring any custom _wallHeight
        if (this._fixedWallHeight !== -1) return this._fixedWallHeight + 3.6;

        return this._wallHeight;
    }

    public set wallHeight(height: number) {
        this._wallHeight = height < 0 ? 0 : height;
    }

    public get wallThicknessMultiplier(): number {
        return this._wallThicknessMultiplier;
    }

    public set wallThicknessMultiplier(multiplier: number) {
        this._wallThicknessMultiplier = multiplier < 0 ? 0 : multiplier;
    }

    public get floorThicknessMultiplier(): number {
        return this._floorThicknessMultiplier;
    }

    public set floorThicknessMultiplier(multiplier: number) {
        this._floorThicknessMultiplier = multiplier < 0 ? 0 : multiplier;
    }

    public get floorHeight(): number {
        return this._fixedWallHeight !== -1 ? this._fixedWallHeight : this._floorHeight;
    }

    public get tileMapWidth(): number {
        return this._width;
    }

    public get tileMapHeight(): number {
        return this._height;
    }

    public get planeCount(): number {
        return this._planes.length;
    }

    private static getFloorHeight(tileMatrix: number[][]): number {
        let highest = 0;

        for (const row of tileMatrix) {
            for (const height of row) {
                if (height > highest) highest = height;
            }
        }

        return highest;
    }

    // The entrance is a row whose leftmost floor tile is strictly left of both neighbors' leftmost tiles.
    private static findEntranceTile(tileMatrix: number[][]): Point | undefined {
        if (!tileMatrix || !tileMatrix.length) return undefined;

        const leftmostFloor: number[] = [];

        for (const row of tileMatrix) {
            if (!row || !row.length) return undefined;

            let leftmost = -1;

            for (let x = 0; x < row.length; x++) {
                if (row[x] >= 0) {
                    leftmost = x;
                    break;
                }
            }

            // rows with no floor get a sentinel that can never win the comparison below
            leftmostFloor.push(leftmost >= 0 ? leftmost : row.length + 1);
        }

        for (let y = 1; y < leftmostFloor.length - 1; y++) {
            if (
                leftmostFloor[y] <= leftmostFloor[y - 1] - 1 &&
                leftmostFloor[y] <= leftmostFloor[y + 1] - 1
            )
                return new Point(leftmostFloor[y], y);
        }

        return undefined;
    }

    // Expands each tile to a 4x4 sub-grid (heights scaled x4). Tiles carrying stair-bevel corner flags
    // (bits 8-11) get their block edges interpolated in thirds between the raised/level corners.
    private static expandFloorGrid(tileMatrix: number[][]): number[][] {
        if (!tileMatrix || !tileMatrix.length) return [];

        const rows = tileMatrix.length;
        const cols = tileMatrix[0].length;
        const expanded: number[][] = [];

        for (let y = 0; y < rows * 4; y++) expanded[y] = [];

        for (let row = 0; row < rows; row++) {
            const blockY = row * 4;

            for (let col = 0; col < cols; col++) {
                const blockX = col * 4;
                const value = tileMatrix[row][col];

                if (value < 0 || value <= 0xff) {
                    // unflagged tile: uniform block (negative sentinels stay unscaled)
                    const expandedValue = value < 0 ? value : value * 4;

                    for (let dy = 0; dy < 4; dy++) {
                        for (let dx = 0; dx < 4; dx++)
                            expanded[blockY + dy][blockX + dx] = expandedValue;
                    }

                    continue;
                }

                const base = (value & 0xff) * 4;
                const nw = base + ((value >> 11) & 0x01) * 3;
                const ne = base + ((value >> 10) & 0x01) * 3;
                const sw = base + ((value >> 9) & 0x01) * 3;
                const se = base + ((value >> 8) & 0x01) * 3;

                // border cells interpolate between corner heights in thirds
                for (let i = 0; i < 3; i++) {
                    const j = i + 1;

                    expanded[blockY][blockX + i] = (nw * (3 - i) + ne * i) / 3;
                    expanded[blockY + 3][blockX + j] = (sw * (3 - j) + se * j) / 3;
                    expanded[blockY + j][blockX] = (nw * (3 - j) + sw * j) / 3;
                    expanded[blockY + i][blockX + 3] = (ne * (3 - i) + se * i) / 3;
                }

                // center cells lean toward their nearest corner
                expanded[blockY + 1][blockX + 1] = nw > base ? base + 2 : base + 1;
                expanded[blockY + 1][blockX + 2] = ne > base ? base + 2 : base + 1;
                expanded[blockY + 2][blockX + 1] = sw > base ? base + 2 : base + 1;
                expanded[blockY + 2][blockX + 2] = se > base ? base + 2 : base + 1;
            }
        }

        return expanded;
    }

    // Flags tiles with exactly-one-step-higher neighbors: bits 11/10/9/8 mark which corners of the
    // tile touch the raised side. All four corners raised (a pit) clears the flags again.
    private static markStairBevels(tileMatrix: number[][]): void {
        if (!tileMatrix || !tileMatrix.length) return;

        const lastRow = tileMatrix.length - 1;
        const lastCol = tileMatrix[0].length - 1;

        for (let row = 1; row < lastRow; row++) {
            for (let col = 1; col < lastCol; col++) {
                const value = tileMatrix[row][col];

                if (value < 0) continue;

                const upLeft = tileMatrix[row - 1][col - 1] & 0xff;
                const up = tileMatrix[row - 1][col] & 0xff;
                const upRight = tileMatrix[row - 1][col + 1] & 0xff;
                const left = tileMatrix[row][col - 1] & 0xff;
                const right = tileMatrix[row][col + 1] & 0xff;
                const downLeft = tileMatrix[row + 1][col - 1] & 0xff;
                const down = tileMatrix[row + 1][col] & 0xff;
                const downRight = tileMatrix[row + 1][col + 1] & 0xff;
                const raised = value + 1;

                let flags =
                    (upLeft === raised || up === raised || left === raised ? 8 : 0) |
                    (upRight === raised || up === raised || right === raised ? 4 : 0) |
                    (downLeft === raised || down === raised || left === raised
                        ? 2
                        : 0) |
                    (downRight === raised || down === raised || right === raised
                        ? 1
                        : 0);

                if (flags === 15) flags = 0;

                tileMatrix[row][col] = value | (flags << 8);
            }
        }
    }

    private static unpadHeightMap(tileMatrix: number[][]): void {
        tileMatrix.shift();
        tileMatrix.pop();

        for (const row of tileMatrix) {
            row.shift();
            row.pop();
        }
    }

    private static padHeightMap(tileMatrix: number[][]): void {
        if (!tileMatrix || !tileMatrix.length) return;

        for (const row of tileMatrix) {
            row.push(RoomPlaneParser.TILE_BLOCKED);
            row.unshift(RoomPlaneParser.TILE_BLOCKED);
        }

        // rows are already width+2 here, so the pad rows span the full padded width
        tileMatrix.push(
            new Array<number>(tileMatrix[0].length).fill(RoomPlaneParser.TILE_BLOCKED),
        );
        tileMatrix.unshift(
            new Array<number>(tileMatrix[0].length).fill(RoomPlaneParser.TILE_BLOCKED),
        );
    }
}
