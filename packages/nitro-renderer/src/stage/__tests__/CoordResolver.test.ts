import { describe, expect, it } from 'vitest';

import { PlaneKind } from '../../room/object/PlaneKind';
import { IsoProjection } from '../coords/IsoProjection';
import { CoordResolver } from '../interaction/CoordResolver';
import { PlaneNode } from '../scene/PlaneNode';

const projection = IsoProjection.createSceneProjection(64);

const makeFloor = (
    x: number,
    y: number,
    z: number,
    sizeX: number,
    sizeY: number,
): PlaneNode => {
    const plane = new PlaneNode(
        PlaneKind.FLOOR,
        { x, y, z },
        { x: sizeX, y: 0, z: 0 },
        { x: 0, y: sizeY, z: 0 },
        [],
        0,
    );

    plane.projectionVisible = true;

    return plane;
};

const makeWall = (): PlaneNode => {
    const plane = new PlaneNode(
        PlaneKind.WALL,
        { x: 0, y: 0, z: 3 },
        { x: 4, y: 0, z: 0 },
        { x: 0, y: 0, z: -3 },
        [],
        0,
    );

    plane.projectionVisible = true;
    plane.normalDirection = { x: 90, y: 0, z: 0 };

    return plane;
};

describe('CoordResolver', () => {
    it('round-trips floor tiles through the projection', () => {
        const floor = makeFloor(0, 0, 0, 8, 8);
        const resolver = new CoordResolver(
            () => projection,
            () => [floor],
        );
        const point = { x: 0, y: 0 };

        for (let tx = 0; tx < 8; tx++) {
            for (let ty = 0; ty < 8; ty++) {
                projection.getScreenPoint(tx + 0.5, ty + 0.5, 0, point);

                const tile = resolver.screenToTile(point.x, point.y);

                expect(tile).toBeDefined();
                expect(tile!.x).toBeCloseTo(tx + 0.5, 6);
                expect(tile!.y).toBeCloseTo(ty + 0.5, 6);
                expect(tile!.z).toBeCloseTo(0, 6);
            }
        }
    });

    it('rejects points outside the plane parallelogram', () => {
        const floor = makeFloor(0, 0, 0, 4, 4);
        const resolver = new CoordResolver(
            () => projection,
            () => [floor],
        );
        const point = { x: 0, y: 0 };

        projection.getScreenPoint(6, 6, 0, point);

        expect(resolver.screenToTile(point.x, point.y)).toBeUndefined();
    });

    it('prefers the front-most floor plane on overlap (raised platforms)', () => {
        const ground = makeFloor(0, 0, 0, 8, 8);
        const platform = makeFloor(2, 2, 2, 2, 2);

        ground.sortDepth = 10;
        platform.sortDepth = 5;

        const resolver = new CoordResolver(
            () => projection,
            () => [ground, platform],
        );
        const point = { x: 0, y: 0 };

        projection.getScreenPoint(3, 3, 2, point);

        const tile = resolver.screenToTile(point.x, point.y);

        expect(tile).toBeDefined();
        expect(tile!.z).toBeCloseTo(2, 6);
        expect(tile!.x).toBeCloseTo(3, 6);
        expect(tile!.y).toBeCloseTo(3, 6);
    });

    it('recovers wall-plane axis distances (getPlanePosition inverse)', () => {
        const wall = makeWall();
        const resolver = new CoordResolver(
            () => projection,
            () => [wall],
        );
        const point = { x: 0, y: 0 };

        // world point at u=0.25 along the wall, v=1/3 down
        projection.getScreenPoint(0 + 4 * 0.25, 0, 3 + -3 * (1 / 3), point);

        const hit = resolver.resolvePlane(wall, point.x, point.y);

        expect(hit).toBeDefined();
        expect(hit!.planeX).toBeCloseTo(4 * 0.25, 6);
        expect(hit!.planeY).toBeCloseTo(3 * (1 / 3), 6);
        expect(hit!.inBounds).toBe(true);
    });

    it('screenToWall resolves the wall with its facing direction', () => {
        const wall = makeWall();
        const resolver = new CoordResolver(
            () => projection,
            () => [wall],
        );
        const point = { x: 0, y: 0 };

        projection.getScreenPoint(2, 0, 1.5, point);

        const hit = resolver.screenToWall(point.x, point.y);

        expect(hit).toBeDefined();
        expect(hit!.direction).toBe(180);
        expect(hit!.x).toBeCloseTo(2, 6);
        expect(hit!.y).toBeCloseTo(1.5, 6);
    });

    it('matches StageGeometry.getPlanePosition NaN semantics for parallel rays', () => {
        // axes spanning a plane parallel to the view ray produce NaN, never a throw
        const degenerate = new PlaneNode(
            PlaneKind.FLOOR,
            { x: 0, y: 0, z: 0 },
            { x: 0, y: 0, z: 0 },
            { x: 0, y: 0, z: 0 },
            [],
            0,
        );
        const resolver = new CoordResolver(
            () => projection,
            () => [degenerate],
        );

        expect(resolver.resolvePlane(degenerate, 0, 0)).toBeUndefined();
    });
});
