import type { IRoomObjectController, IVector3D } from '@nitrodevco/nitro-api';
import { RoomObjectCategoryEnum, RoomObjectUserTypeName, RoomObjectVariableEnum, Vector3d } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import type { PlacementOrigin } from '../interaction/SurfaceResolver';
import { SurfaceResolver } from '../interaction/SurfaceResolver';
import { RoomObjectHandle } from '../room/RoomObjectHandle';
import type { ObjectNode } from '../scene/ObjectNode';

type ModelValues = Partial<Record<RoomObjectVariableEnum, unknown>>;

// a handle over a stand-in controller: the resolver only ever reads model values,
// location, direction and type, and writes the first two back
const makeHandle = (model: ModelValues, location: IVector3D, direction: IVector3D, type: string = 'furni'): RoomObjectHandle => {
    const object = {
        id: 1,
        instanceId: 1,
        type,
        model: {
            getValue: (key: RoomObjectVariableEnum) => model[key],
            setValue: (key: RoomObjectVariableEnum, value: unknown) => (model[key] = value),
        },
        getLocation: () => location,
        getDirection: () => direction,
        setLocation: (vector: IVector3D) => {
            location.x = vector.x;
            location.y = vector.y;
            location.z = vector.z;
        },
        // RoomObject wraps every axis into [0,360); the drag path reads it back
        setDirection: (vector: IVector3D) => {
            direction.x = (((vector.x % 360) + 360) % 360);
            direction.y = (((vector.y % 360) + 360) % 360);
            direction.z = (((vector.z % 360) + 360) % 360);
        },
    } as unknown as IRoomObjectController;

    return new RoomObjectHandle(object, null as unknown as ObjectNode, RoomObjectCategoryEnum.Floor, { toCanvas: (x, y) => ({ x, y }) });
};

const walkable = (over: ModelValues = {}): ModelValues => ({
    [RoomObjectVariableEnum.FurnitureCanStandOn]: 1,
    [RoomObjectVariableEnum.FurnitureCanSitOn]: 0,
    [RoomObjectVariableEnum.FurnitureCanLayOn]: 0,
    [RoomObjectVariableEnum.FurnitureSizeX]: 1,
    [RoomObjectVariableEnum.FurnitureSizeY]: 1,
    [RoomObjectVariableEnum.FurnitureSizeZ]: 1,
    ...over,
});

// what RoomObjectMouseEvent carries: sprite origin plus the pointer inside the sprite
const at = (spriteOffsetX: number, spriteOffsetY: number, localX: number, localY: number) =>
    ({ spriteOffsetX, spriteOffsetY, localX, localY });

const tile = (height: number, blocked = false): number => ((height * 0x0100) | (blocked ? 0x4000 : 0));

const grid = (resolver: SurfaceResolver, size: number, overrides: Record<number, number> = {}): void => {
    const heights = new Array<number>(size * size).fill(tile(0));

    for (const [index, value] of Object.entries(overrides)) heights[Number(index)] = value;

    resolver.heightMap.setMap(size, size, heights);
};

const zoomedIn = () => new SurfaceResolver(() => 64);

describe('SurfaceResolver.surfaceLocation', () => {
    it('resolves a click onto the furni tile under the pointer', () => {
        const resolver = zoomedIn();
        const handle = makeHandle(walkable(), new Vector3d(2, 3, 0), new Vector3d());

        const surface = resolver.surfaceLocation(handle, at(-32, -32, 32, 0));

        expect(surface).toBeDefined();
        expect(surface!.x).toBe(2);
        expect(surface!.y).toBe(3);
        expect(surface!.z).toBe(1);
    });

    it('ignores furni that cannot be stood, sat or laid on', () => {
        const resolver = zoomedIn();
        const handle = makeHandle(
            walkable({ [RoomObjectVariableEnum.FurnitureCanStandOn]: 0 }),
            new Vector3d(2, 3, 0),
            new Vector3d(),
        );

        expect(resolver.surfaceLocation(handle, at(-32, -32, 32, 0))).toBeUndefined();
    });

    it('rejects a point that lands outside the footprint', () => {
        const resolver = zoomedIn();
        const handle = makeHandle(walkable(), new Vector3d(2, 3, 0), new Vector3d());

        // one whole tile further right than the 1x1 surface reaches
        expect(resolver.surfaceLocation(handle, at(-32, -32, 96, 0))).toBeUndefined();
    });

    it('swaps the footprint axes for a furni turned side-on', () => {
        const resolver = zoomedIn();
        const model = walkable({ [RoomObjectVariableEnum.FurnitureSizeY]: 2 });
        const pointer = at(0, -32, 32, 0);

        const turned = resolver.surfaceLocation(makeHandle(model, new Vector3d(), new Vector3d(90)), pointer);

        expect(turned).toBeDefined();
        expect(turned!.x).toBe(1);
        expect(turned!.y).toBe(0);

        // the same 1x2 facing forward is only one tile wide, so the point misses it
        expect(resolver.surfaceLocation(makeHandle(model, new Vector3d(), new Vector3d()), pointer)).toBeUndefined();
    });

    it('drops a seat surface half a tile, in the un-projection and in z', () => {
        const resolver = zoomedIn();
        const size = { [RoomObjectVariableEnum.FurnitureSizeX]: 2, [RoomObjectVariableEnum.FurnitureSizeY]: 2 };
        const pointer = at(-32, -16, 32, 0);

        const stand = resolver.surfaceLocation(makeHandle(walkable(size), new Vector3d(2, 3, 0), new Vector3d()), pointer);
        const seat = resolver.surfaceLocation(
            makeHandle(
                walkable({ ...size, [RoomObjectVariableEnum.FurnitureCanStandOn]: 0, [RoomObjectVariableEnum.FurnitureCanSitOn]: 1 }),
                new Vector3d(2, 3, 0),
                new Vector3d(),
            ),
            pointer,
        );

        expect(stand!.x).toBe(3);
        expect(stand!.y).toBe(4);
        expect(stand!.z).toBe(1);

        // half a tile lower means the same pixel lands one tile nearer the viewer
        expect(seat!.x).toBe(2);
        expect(seat!.y).toBe(3);
        expect(seat!.z).toBe(0.5);
    });
});

describe('SurfaceResolver.validateFurnitureLocation', () => {
    it('short-circuits an unmoved, unturned object without consulting the grid', () => {
        const resolver = zoomedIn();
        const previous = new Vector3d(1, 1, 2);
        const handle = makeHandle(walkable(), new Vector3d(1, 1, 2), new Vector3d());

        // no height map has been set, so anything that queried it would fail
        const location = resolver.validateFurnitureLocation(handle, new Vector3d(1, 1, 0), previous, new Vector3d());

        expect(location).toBeDefined();
        expect(location).not.toBe(previous);
        expect(location!.x).toBe(1);
        expect(location!.y).toBe(1);
        expect(location!.z).toBe(2);
    });

    it('answers with the target tile height, or nothing when the tile is blocked', () => {
        const resolver = zoomedIn();

        grid(resolver, 4, { [(1 * 4) + 1]: tile(1.5), [(2 * 4) + 2]: tile(0, true) });

        const handle = makeHandle(walkable(), new Vector3d(), new Vector3d());
        const free = resolver.validateFurnitureLocation(handle, new Vector3d(1, 1, 0), new Vector3d(), new Vector3d());

        expect(free!.z).toBe(1.5);
        expect(resolver.validateFurnitureLocation(handle, new Vector3d(2, 2, 0), new Vector3d(), new Vector3d())).toBeUndefined();
    });

    it('tests the tiles a rotation gains, not the ones it already covers', () => {
        const resolver = zoomedIn();

        grid(resolver, 4, { [(0 * 4) + 1]: tile(0, true) });

        // a 1x2 turning to face east sweeps out of (0,1) and into the blocked (1,0)
        const handle = makeHandle(
            walkable({ [RoomObjectVariableEnum.FurnitureSizeY]: 2 }),
            new Vector3d(),
            new Vector3d(90),
        );

        expect(resolver.validateFurnitureLocation(handle, new Vector3d(), new Vector3d(), new Vector3d())).toBeUndefined();
    });
});

describe('SurfaceResolver.isValidLocation', () => {
    it('allows a half-turn without touching the grid', () => {
        const resolver = zoomedIn();
        const handle = makeHandle(walkable(), new Vector3d(1, 1, 0), new Vector3d());

        // the footprint is identical at 180 degrees, and the map is still empty
        expect(resolver.isValidLocation(handle, new Vector3d(180))).toBe(true);
    });

    it('checks the swapped footprint for a quarter-turn', () => {
        const free = zoomedIn();
        const blocked = zoomedIn();

        grid(free, 4);
        grid(blocked, 4, { [(0 * 4) + 1]: tile(0, true) });

        const model = walkable({ [RoomObjectVariableEnum.FurnitureSizeY]: 2 });

        expect(free.isValidLocation(makeHandle(model, new Vector3d(), new Vector3d()), new Vector3d(90))).toBe(true);
        expect(blocked.isValidLocation(makeHandle(model, new Vector3d(), new Vector3d()), new Vector3d(90))).toBe(false);
    });
});

describe('SurfaceResolver.validateWallItemLocation', () => {
    const origin = new Vector3d(1, 2, 3);
    const wallWidth = new Vector3d(4, 0, 0);
    const wallHeight = new Vector3d(0, 0, -3);
    const item = () => makeHandle(
        {
            [RoomObjectVariableEnum.FurnitureSizeX]: 1,
            [RoomObjectVariableEnum.FurnitureSizeZ]: 1,
            [RoomObjectVariableEnum.FurnitureCenterZ]: 0.5,
        },
        new Vector3d(),
        new Vector3d(),
    );

    it('maps an in-range position back onto the wall in world space', () => {
        const resolver = zoomedIn();
        const location = resolver.validateWallItemLocation(item(), origin, wallWidth, wallHeight, 2, 1);

        expect(location!.x).toBeCloseTo(3, 6);
        expect(location!.y).toBeCloseTo(2, 6);
        expect(location!.z).toBeCloseTo(2, 6);
    });

    it('clamps a position that hangs off either edge', () => {
        const resolver = zoomedIn();
        const low = resolver.validateWallItemLocation(item(), origin, wallWidth, wallHeight, 0, 0);
        const high = resolver.validateWallItemLocation(item(), origin, wallWidth, wallHeight, 10, 10);

        expect(low!.x).toBeCloseTo(1.5, 6);
        expect(low!.z).toBeCloseTo(2.5, 6);
        expect(high!.x).toBeCloseTo(4.5, 6);
        expect(high!.z).toBeCloseTo(0.5, 6);
    });

    it('gives up when the item is wider than the wall', () => {
        const resolver = zoomedIn();
        const oversized = makeHandle(
            {
                [RoomObjectVariableEnum.FurnitureSizeX]: 10,
                [RoomObjectVariableEnum.FurnitureSizeZ]: 1,
                [RoomObjectVariableEnum.FurnitureCenterZ]: 0.5,
            },
            new Vector3d(),
            new Vector3d(),
        );

        expect(resolver.validateWallItemLocation(oversized, origin, wallWidth, wallHeight, 2, 1)).toBeUndefined();
    });
});

describe('SurfaceResolver.moveFurnitureTo', () => {
    // 1x2 that only fits at (2,2) once it has turned side-on
    const upright = (direction: number) => makeHandle(
        walkable({
            [RoomObjectVariableEnum.FurnitureSizeY]: 2,
            [RoomObjectVariableEnum.FurnitureAllowedDirections]: [0, 90],
        }),
        new Vector3d(),
        new Vector3d(direction),
    );

    const fromOrigin = (): PlacementOrigin => ({ location: new Vector3d(), direction: new Vector3d() });

    it('keeps the facing the drag started with, and rounds the tile at the half', () => {
        const resolver = zoomedIn();

        grid(resolver, 4);

        const handle = makeHandle(walkable(), new Vector3d(), new Vector3d());

        expect(resolver.moveFurnitureTo(handle, { tileX: 1.4, tileY: 2.6 }, fromOrigin())).toBe(true);
        expect(handle.location.x).toBe(1);
        expect(handle.location.y).toBe(3);
        expect(handle.direction.x).toBe(0);
    });

    it('turns one allowed step when the starting facing does not fit', () => {
        const resolver = zoomedIn();

        grid(resolver, 4, { [(3 * 4) + 2]: tile(0, true) });

        const handle = upright(0);

        expect(resolver.moveFurnitureTo(handle, { tileX: 2, tileY: 2 }, fromOrigin())).toBe(true);
        expect(handle.direction.x).toBe(90);
        expect(handle.location.x).toBe(2);
        expect(handle.location.y).toBe(2);
    });

    it('leaves the object untouched when neither facing fits', () => {
        const resolver = zoomedIn();

        grid(resolver, 4, { [(3 * 4) + 2]: tile(0, true), [(2 * 4) + 3]: tile(0, true) });

        const handle = upright(180);

        expect(resolver.moveFurnitureTo(handle, { tileX: 2, tileY: 2 }, fromOrigin())).toBe(false);
        expect(handle.direction.x).toBe(180);
        expect(handle.location.x).toBe(0);
        expect(handle.location.y).toBe(0);
    });
});

describe('SurfaceResolver.moveWallItemTo', () => {
    const point = {
        wallLocation: new Vector3d(1, 2, 3),
        wallWidth: new Vector3d(4, 0, 0),
        wallHeight: new Vector3d(0, 0, -3),
        x: 2,
        y: 1,
        direction: 90,
    };

    const item = (sizeX: number) => makeHandle(
        {
            [RoomObjectVariableEnum.FurnitureSizeX]: sizeX,
            [RoomObjectVariableEnum.FurnitureSizeZ]: 1,
            [RoomObjectVariableEnum.FurnitureCenterZ]: 0.5,
        },
        new Vector3d(),
        new Vector3d(),
    );

    it('lands the item on the wall facing the wall', () => {
        const handle = item(1);

        expect(zoomedIn().moveWallItemTo(handle, point)).toBe(true);
        expect(handle.location.x).toBeCloseTo(3, 6);
        expect(handle.location.z).toBeCloseTo(2, 6);
        expect(handle.direction.x).toBe(90);
    });

    it('leaves the item alone when it does not fit the wall', () => {
        const handle = item(10);

        expect(zoomedIn().moveWallItemTo(handle, point)).toBe(false);
        expect(handle.location.x).toBe(0);
        expect(handle.direction.x).toBe(0);
    });
});

describe('SurfaceResolver.nextValidDirection / initialDirection', () => {
    const ringed = (over: ModelValues) => makeHandle(
        walkable({ [RoomObjectVariableEnum.FurnitureSizeY]: 2, ...over }),
        new Vector3d(),
        new Vector3d(),
    );

    it('answers with the turn when it fits and undefined when it does not', () => {
        const free = zoomedIn();
        const blocked = zoomedIn();

        grid(free, 4);
        grid(blocked, 4, { [(0 * 4) + 1]: tile(0, true) });

        const model = { [RoomObjectVariableEnum.FurnitureAllowedDirections]: [0, 90] };

        expect(free.nextValidDirection(ringed(model), true)).toBe(90);
        expect(blocked.nextValidDirection(ringed(model), true)).toBeUndefined();
    });

    it('reports no change rather than a refusal for a type with no ring', () => {
        const resolver = zoomedIn();
        const handle = makeHandle(walkable(), new Vector3d(), new Vector3d(180));

        // the ring is empty, so the "next" facing is the current one and it trivially fits
        expect(resolver.nextValidDirection(handle, true)).toBe(180);
    });

    it('starts a dropped copy on the first entry of its ring, if it has one', () => {
        const resolver = zoomedIn();

        expect(resolver.initialDirection(ringed({ [RoomObjectVariableEnum.FurnitureAllowedDirections]: [270, 0, 90] }))).toBe(270);
        expect(resolver.initialDirection(makeHandle(walkable(), new Vector3d(), new Vector3d()))).toBeUndefined();
    });
});

describe('SurfaceResolver.getValidRoomObjectDirection', () => {
    const ring = (direction: number, type = 'furni', over: ModelValues = {}) => makeHandle(
        { [RoomObjectVariableEnum.FurnitureAllowedDirections]: [0, 90, 180, 270], ...over },
        new Vector3d(),
        new Vector3d(direction),
        type,
    );

    it('steps to the neighbouring allowed direction and wraps at both ends', () => {
        const resolver = zoomedIn();

        expect(resolver.getValidRoomObjectDirection(ring(90), true)).toBe(180);
        expect(resolver.getValidRoomObjectDirection(ring(90), false)).toBe(0);
        expect(resolver.getValidRoomObjectDirection(ring(270), true)).toBe(0);
        expect(resolver.getValidRoomObjectDirection(ring(0), false)).toBe(270);
    });

    it('snaps an off-ring angle to the next allowed one before stepping', () => {
        const resolver = zoomedIn();

        expect(resolver.getValidRoomObjectDirection(ring(45), true)).toBe(180);
        expect(resolver.getValidRoomObjectDirection(ring(45), false)).toBe(0);
        // past the last entry there is nothing to snap to, so it restarts at index 0
        expect(resolver.getValidRoomObjectDirection(ring(300), true)).toBe(90);
        expect(resolver.getValidRoomObjectDirection(ring(300), false)).toBe(270);
    });

    it('keeps the current direction when the object has no ring', () => {
        const resolver = zoomedIn();
        const handle = makeHandle({}, new Vector3d(), new Vector3d(135));

        expect(resolver.getValidRoomObjectDirection(handle, true)).toBe(135);
    });

    it('reads the pet ring for a monsterplant', () => {
        const resolver = zoomedIn();
        const plant = ring(0, RoomObjectUserTypeName.MonsterPlant, { [RoomObjectVariableEnum.PetAllowedDirections]: [0, 180] });

        expect(resolver.getValidRoomObjectDirection(plant, true)).toBe(180);
    });
});
