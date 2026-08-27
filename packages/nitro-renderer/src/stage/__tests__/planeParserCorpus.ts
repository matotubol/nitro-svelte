import type { IVector3D } from '@nitrodevco/nitro-api';

import { RoomPlaneParser } from '../../room/object/RoomPlaneParser';

// Shared corpus + serializer for the RoomPlaneParser golden freeze.
// Models use the heightmap char format: 'x'/'X' blocked, otherwise base-36 height.

export type PlaneDump = {
    type: number;
    loc: number[] | null;
    leftSide: number[] | null;
    rightSide: number[] | null;
    normal: number[] | null;
    normalDirection: number[] | null;
    secondaryNormals: number[][];
    maskCount: number;
};

export type ParserDump = {
    planeCount: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    floorHeight: number;
    wallHeight: number;
    tileMapWidth: number;
    tileMapHeight: number;
    tileHeights: number[][];
    planes: PlaneDump[];
    mapData: unknown;
};

type ModelOptions = {
    wallHeight?: number;
    fixedWallsHeight?: number;
    wallThicknessMultiplier?: number;
    floorThicknessMultiplier?: number;
    entryTile?: { x: number; y: number };
};

type HoleSpec = { id: number; x: number; y: number; width: number; height: number; invert?: boolean };

const vec = (v: IVector3D | undefined): number[] | null => (v ? [v.x, v.y, v.z] : null);

export const dumpParser = (parser: RoomPlaneParser): ParserDump => {
    const planes: PlaneDump[] = [];

    for (let id = 0; id < parser.planeCount; id++) {
        planes.push({
            type: parser.getPlaneType(id),
            loc: vec(parser.getPlaneLocation(id)),
            leftSide: vec(parser.getPlaneLeftSide(id)),
            rightSide: vec(parser.getPlaneRightSide(id)),
            normal: vec(parser.getPlaneNormal(id)),
            normalDirection: vec(parser.getPlaneNormalDirection(id)),
            secondaryNormals: parser.getPlaneSecondaryNormals(id).map((n) => vec(n)!),
            maskCount: parser.getPlaneMaskCount(id),
        });
    }

    const tileHeights: number[][] = [];

    for (let y = 0; y < parser.tileMapHeight; y++) {
        const row: number[] = [];

        for (let x = 0; x < parser.tileMapWidth; x++) row.push(parser.getTileHeight(x, y));

        tileHeights.push(row);
    }

    const mapData = parser.getMapData();

    return {
        planeCount: parser.planeCount,
        minX: parser.minX,
        maxX: parser.maxX,
        minY: parser.minY,
        maxY: parser.maxY,
        floorHeight: parser.floorHeight,
        wallHeight: parser.wallHeight,
        tileMapWidth: parser.tileMapWidth,
        tileMapHeight: parser.tileMapHeight,
        tileHeights,
        planes,
        mapData: {
            width: mapData.width,
            height: mapData.height,
            wallHeight: mapData.wallHeight,
            fixedWallsHeight: mapData.fixedWallsHeight,
            dimensions: mapData.dimensions,
            tileMap: mapData.tileMap.map((row) => row.map((tile) => tile.height)),
            holeMap: mapData.holeMap,
        },
    };
};

// Mirrors RoomStage.parseFloorPlan: model rows -> heightmap -> door detection -> parser drive.
export const driveModel = (rows: string[], options: ModelOptions = {}): RoomPlaneParser => {
    let height = rows.length;

    // legacy FloorHeightMapMessageParser drops a single trailing empty row
    if (height > 0 && rows[height - 1] === '') height -= 1;

    let width = 0;

    for (let y = 0; y < height; y++) {
        if (rows[y].length > width) width = rows[y].length;
    }

    const heightMap: number[][] = [];

    for (let y = 0; y < height; y++) {
        const heights: number[] = [];

        for (let x = 0; x < width; x++) heights.push(RoomPlaneParser.TILE_BLOCKED);

        heightMap.push(heights);
    }

    for (let y = 0; y < height; y++) {
        const text = rows[y];

        for (let x = 0; x < text.length; x++) {
            const char = text.charAt(x);

            heightMap[y][x] = char === 'x' || char === 'X' ? RoomPlaneParser.TILE_BLOCKED : parseInt(char, 36);
        }
    }

    let doorX = -1;
    let doorY = -1;
    let doorZ = 0;

    const parser = new RoomPlaneParser();
    const entryTile = options.entryTile;

    if (options.wallHeight !== undefined) parser.wallHeight = options.wallHeight;
    if (options.wallThicknessMultiplier !== undefined) parser.wallThicknessMultiplier = options.wallThicknessMultiplier;
    if (options.floorThicknessMultiplier !== undefined)
        parser.floorThicknessMultiplier = options.floorThicknessMultiplier;

    parser.initializeTileMap(width, height);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const tileHeight = heightMap[y]?.[x] ?? RoomPlaneParser.TILE_BLOCKED;

            if (
                ((y > 0 && y < height - 1) || (x > 0 && x < width - 1)) &&
                tileHeight !== RoomPlaneParser.TILE_BLOCKED &&
                (!entryTile || (x === entryTile.x && y === entryTile.y))
            ) {
                if (
                    (heightMap[y - 1]?.[x] ?? RoomPlaneParser.TILE_BLOCKED) === RoomPlaneParser.TILE_BLOCKED &&
                    (heightMap[y]?.[x - 1] ?? RoomPlaneParser.TILE_BLOCKED) === RoomPlaneParser.TILE_BLOCKED &&
                    (heightMap[y + 1]?.[x] ?? RoomPlaneParser.TILE_BLOCKED) === RoomPlaneParser.TILE_BLOCKED
                ) {
                    doorX = x + 0.5;
                    doorY = y;
                    doorZ = tileHeight;
                }

                if (
                    (heightMap[y - 1]?.[x] ?? RoomPlaneParser.TILE_BLOCKED) === RoomPlaneParser.TILE_BLOCKED &&
                    (heightMap[y]?.[x - 1] ?? RoomPlaneParser.TILE_BLOCKED) === RoomPlaneParser.TILE_BLOCKED &&
                    (heightMap[y]?.[x + 1] ?? RoomPlaneParser.TILE_BLOCKED) === RoomPlaneParser.TILE_BLOCKED
                ) {
                    doorX = x;
                    doorY = y + 0.5;
                    doorZ = tileHeight;
                }
            }

            parser.setTileHeight(x, y, tileHeight);
        }
    }

    parser.setTileHeight(Math.floor(doorX), Math.floor(doorY), doorZ);
    parser.initializeFromTileData(options.fixedWallsHeight ?? -1);
    parser.setTileHeight(Math.floor(doorX), Math.floor(doorY), doorZ + parser.wallHeight);

    return parser;
};

// Mirrors the RoomLogic runtime hole flow: parse, add holes, export map data, re-init a fresh parser from it.
const driveHoles = (rows: string[], holes: HoleSpec[]): RoomPlaneParser => {
    const first = driveModel(rows);

    for (const hole of holes) first.addFloorHole(hole.id, hole.x, hole.y, hole.width, hole.height, hole.invert ?? false);

    const mapData = first.getMapData();
    const parser = new RoomPlaneParser();

    parser.initializeFromMapData(mapData);

    return parser;
};

const MODELS: Record<string, string[]> = {
    flat_square: ['xxxxxx', 'x00000', 'x00000', 'x00000', 'x00000', 'x00000'],
    door_left_recessed: ['xxxxxx', 'xx0000', 'x00000', 'xx0000', 'xxxxxx'],
    door_top_edge: ['xx0xxx', 'x00000', 'x00000', 'x00000', 'xxxxxx'],
    door_bottom_edge: ['xxxxxx', 'x00000', 'x00000', 'x00000', 'xx0xxx'],
    l_shape: ['xxxxxxxx', 'x0000xxx', 'x0000xxx', 'x0000000', 'x0000000', 'xxxxxxxx'],
    u_shape: ['xxxxxxxx', 'x00xx00x', 'x00xx00x', 'x000000x', 'x000000x', 'xxxxxxxx'],
    stairs_digits: ['xxxxxx', 'x0123x', 'x0123x', 'x0123x', 'xxxxxx'],
    stairs_letters: ['xxxxxxxx', 'x89abcdx', 'x89abcdx', 'x89ABCDx', 'xxxxxxxx'],
    tall_plateau: ['xxxxx', 'xwvux', 'xwvux', 'xxxxx'],
    island_hole: ['xxxxxxx', 'x00000x', 'x0xx00x', 'x0xx00x', 'x00000x', 'xxxxxxx'],
    peninsula: ['xxxxxxx', 'x00000x', 'xxx0xxx', 'xxx0xxx', 'xxxxxxx'],
    corridor: ['xxxxxxxxx', 'x00xxx00x', 'x0000000x', 'x00xxx00x', 'xxxxxxxxx'],
    ragged_rows: ['xxxxxxx', 'x000', 'x00000', 'x0', 'xxxxxxx'],
    model_a_like: ['xxxx', 'x000', '0000', 'x000', 'x000', 'x000', 'x000', 'xxxx'],
    model_c_like: [
        'xxxxxxxxxxxx',
        'x00000000000',
        '000000000000',
        'x00000000000',
        'x00000000000',
        'x00000000000',
        'xxxxxxxxxxxx',
    ],
};

const HOLE_BASE: string[] = ['xxxxxxx', 'x000000', 'x000000', 'x000000', 'x000000', 'x000000'];

export const buildPlaneParserGolden = (): Record<string, unknown> => {
    const scenarios: Record<string, unknown> = {};

    for (const [name, rows] of Object.entries(MODELS)) scenarios[name] = dumpParser(driveModel(rows));

    scenarios.fixed_wall_height = dumpParser(driveModel(MODELS.flat_square, { fixedWallsHeight: 2 }));
    scenarios.custom_wall_height = dumpParser(driveModel(MODELS.flat_square, { wallHeight: 7.5 }));
    scenarios.thickness_multipliers = dumpParser(
        driveModel(MODELS.l_shape, { wallThicknessMultiplier: 0.5, floorThicknessMultiplier: 2 }),
    );

    // Holes clear of the wall-walk start tile: walls survive, wall-cutting paths exercised.
    scenarios.floor_holes = dumpParser(
        driveHoles(HOLE_BASE, [
            { id: 1, x: 3, y: 3, width: 2, height: 1 },
            { id: 2, x: 2, y: 1, width: 2, height: 1 },
            { id: 3, x: 5, y: 4, width: 9, height: 9 },
        ]),
    );
    // Hole covering the top-left floor tile: legacy walk starts inside the hole and hides every wall.
    scenarios.floor_holes_corner = dumpParser(driveHoles(HOLE_BASE, [{ id: 4, x: -2, y: -1, width: 4, height: 3 }]));
    scenarios.floor_holes_inverted = dumpParser(driveHoles(HOLE_BASE, [{ id: 5, x: 1, y: 1, width: 4, height: 3, invert: true }]));
    scenarios.floor_holes_inverted_full = dumpParser(
        driveHoles(HOLE_BASE, [{ id: 6, x: 1, y: 1, width: 6, height: 5, invert: true }]),
    );
    scenarios.stairs_with_hole = dumpParser(driveHoles(MODELS.stairs_digits, [{ id: 1, x: 2, y: 1, width: 1, height: 2 }]));

    // Highlight areas append planes at the end; clearHighlightArea pops them again.
    const highlightParser = driveModel(MODELS.l_shape);
    const basePlaneCount = highlightParser.planeCount;

    highlightParser.initializeHighlightArea(1, 1, 2, 2);

    const highlightDump = dumpParser(highlightParser);
    const highlighterFlags: boolean[] = [];

    for (let id = 0; id < highlightParser.planeCount; id++)
        highlighterFlags.push(highlightParser.isPlaneTemporaryHighlighter(id));

    const clearedCount = highlightParser.clearHighlightArea();

    scenarios.highlight = {
        basePlaneCount,
        withHighlight: highlightDump,
        highlighterFlags,
        clearedCount,
        planeCountAfterClear: highlightParser.planeCount,
    };

    return { scenarios };
};
