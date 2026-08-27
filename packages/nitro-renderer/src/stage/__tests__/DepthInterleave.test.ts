import type { IRoomObject, IRoomObjectSprite } from '@nitrodevco/nitro-api';
import type { Container } from 'pixi.js';
import { RenderLayer, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { IsoProjection } from '../coords/IsoProjection';
import { objectDepthKey, spriteDepthKey } from '../scene/DepthKey';
import { ObjectNode } from '../scene/ObjectNode';

const makeObject = (x: number, y: number, z: number): IRoomObject => ({
    getLocation: () => ({ x, y, z }),
    updateCounter: 1,
} as unknown as IRoomObject);

let nextRecordId = 1;

const makeRecord = (relativeDepth: number): IRoomObjectSprite => ({
    id: nextRecordId++,
    updateCounter: 1,
    visible: true,
    texture: Texture.WHITE,
    offsetX: 0,
    offsetY: 0,
    flipH: false,
    flipV: false,
    alpha: 255,
    color: 0xffffff,
    blendMode: 'normal',
    filters: [],
    relativeDepth,
} as unknown as IRoomObjectSprite);

// avatar-in-chair: chair at tile z=0, avatar sitting ON the seat (z = chair sizeZ).
// Legacy interleave on the shared depth list: seat behind the avatar body, backrest
// in front of it — pure DepthKey packing, no per-object grouping.
describe('avatar-in-chair depth interleaving', () => {
    it('orders seat -> avatar body -> backrest exactly like the legacy sort', () => {
        const projection = IsoProjection.createSceneProjection(64);
        const layer = new RenderLayer({ sortableChildren: false });

        const chairNode = new ObjectNode(layer);
        const avatarNode = new ObjectNode(layer);

        const chair = makeObject(5, 5, 0);
        // sit z semantics: UserUpdate places the avatar at sourceZ + height (seat top)
        const avatar = makeObject(5, 5, 1);

        // representative chair layers: seat body behind the sitter, backrest layer in front
        const seat = makeRecord(0.1);
        const backrest = makeRecord(-0.04);
        // AvatarVisualization constants: body -0.01, shadow 1
        const body = makeRecord(-0.01);
        const shadow = makeRecord(1);

        // emulate the visuals pass: per-node location memo + diff, shared order counter
        let order = 0;

        chairNode.updateLocation(chair, projection, 1);
        chairNode.sync([seat, backrest], 1, 1, true, order);
        order += chairNode.visibleCount;

        avatarNode.updateLocation(avatar, projection, 1);
        avatarNode.sync([body, shadow], 2, 1, true, order);

        layer.sortRenderLayerChildren();

        const names = new Map<Container, string>([
            [chairNode.container.children[0], 'seat'],
            [chairNode.container.children[1], 'backrest'],
            [avatarNode.container.children[0], 'body'],
            [avatarNode.container.children[1], 'shadow'],
        ]);

        const drawOrder = layer.renderLayerChildren.map(child => names.get(child));

        // deeper keys draw first; the avatar's higher z pulls it in front of the seat,
        // the backrest's negative relativeDepth still beats it
        expect(drawOrder).toEqual(['shadow', 'seat', 'body', 'backrest']);

        // zIndex must be the exact legacy packing: -(objectKey + relativeDepth + 3.7e-11*order)
        const scratch = { x: 0, y: 0, z: 0 };

        projection.getScreenPosition(5, 5, 0, scratch);

        const chairKey = objectDepthKey(scratch.z, Math.round(scratch.x));

        projection.getScreenPosition(5, 5, 1, scratch);

        const avatarKey = objectDepthKey(scratch.z, Math.round(scratch.x));

        expect(chairNode.container.children[0].zIndex).toBe(-spriteDepthKey(chairKey, 0.1, 0));
        expect(chairNode.container.children[1].zIndex).toBe(-spriteDepthKey(chairKey, -0.04, 1));
        expect(avatarNode.container.children[0].zIndex).toBe(-spriteDepthKey(avatarKey, -0.01, 2));
        expect(avatarNode.container.children[1].zIndex).toBe(-spriteDepthKey(avatarKey, 1, 3));
    });

    it('walking avatar keys depth from the ROUNDED tile so it sorts with that tile', () => {
        const projection = IsoProjection.createSceneProjection(64);
        const layer = new RenderLayer({ sortableChildren: false });
        const node = new ObjectNode(layer);

        // mid-step between tiles: smooth x/y, depth snapped to the rounded tile
        node.updateLocation(makeObject(5.4, 5, 0), projection, 1);
        node.sync([makeRecord(-0.01)], 1, 1, true, 0);

        const scratch = { x: 0, y: 0, z: 0 };

        projection.getScreenPosition(5.4, 5, 0, scratch);

        const screenX = Math.round(scratch.x);

        projection.getScreenPosition(5, 5, 0, scratch);

        expect(node.container.children[0].zIndex).toBe(-spriteDepthKey(objectDepthKey(scratch.z, screenX), -0.01, 0));
    });
});
