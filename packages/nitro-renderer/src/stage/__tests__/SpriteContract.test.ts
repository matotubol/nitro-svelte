import type { IRoomObject } from '@nitrodevco/nitro-api';
import type { Filter, Sprite, Texture } from 'pixi.js';
import { RenderLayer, Texture as PixiTexture } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { RoomObjectSprite, SpriteDirtyFlags } from '../../room/object/visualization/RoomObjectSprite';
import { RoomObjectSpriteVisualization } from '../../room/object/visualization/RoomObjectSpriteVisualization';
import { IsoProjection } from '../coords/IsoProjection';
import { ObjectNode } from '../scene/ObjectNode';

// createSprites is protected: real subclasses call it, tests need the same door
class TestVisualization extends RoomObjectSpriteVisualization {
    public setSpriteCount(count: number): void {
        this.createSprites(count);
    }
}

const makeObject = (x: number, y: number, z: number): IRoomObject => ({
    getLocation: () => ({ x, y, z }),
    updateCounter: 1,
} as unknown as IRoomObject);

describe('RoomObjectSprite dirty classes', () => {
    it('starts fully dirty and consume clears', () => {
        const record = new RoomObjectSprite();

        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.ALL);
        expect(record.consumeDirty()).toBe(0);
    });

    it('each property flips only its own class bit', () => {
        const record = new RoomObjectSprite();

        record.consumeDirty();

        record.texture = PixiTexture.WHITE;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.TEXTURE);

        record.offsetX = 4;
        record.flipH = true;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.TRANSFORM);

        record.alpha = 128;
        record.color = 0x123456;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.PAINT);

        record.visible = false;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.VISIBILITY);

        record.tag = 'seat';
        record.alphaTolerance = 3;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.HIT);

        record.relativeDepth = 2;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.DEPTH);

        record.posture = 'sit';
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.META);

        // real Filter construction needs a DOM; identity is all the record checks
        record.filters = [{} as unknown as Filter];
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.FILTERS);
    });

    it('filters: same-instance reassign stays clean, a fresh array marks FILTERS', () => {
        const record = new RoomObjectSprite();

        record.consumeDirty();

        const filters: Filter[] = [];

        record.filters = filters;
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.FILTERS);

        const version = record.updateCounter;

        // per-frame reassign of the SAME array (animated furni layers) must be free
        record.filters = filters;
        expect(record.updateCounter).toBe(version);
        expect(record.consumeDirty()).toBe(0);

        record.filters = [];
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.FILTERS);
    });

    it('bits accumulate until consumed and each mutation bumps the version', () => {
        const record = new RoomObjectSprite();

        record.consumeDirty();

        const version = record.updateCounter;

        record.offsetY = 7;
        record.alpha = 10;

        expect(record.updateCounter).toBe(version + 2);
        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.TRANSFORM | SpriteDirtyFlags.PAINT);
    });

    it('same-value writes stay clean: no bit, no version move', () => {
        const record = new RoomObjectSprite();

        record.offsetX = 5;
        record.consumeDirty();

        const version = record.updateCounter;

        record.offsetX = 5;

        expect(record.updateCounter).toBe(version);
        expect(record.consumeDirty()).toBe(0);
    });

    it('increaseUpdateCounter marks everything (legacy force-refresh path)', () => {
        const record = new RoomObjectSprite();

        record.consumeDirty();
        record.increaseUpdateCounter();

        expect(record.consumeDirty()).toBe(SpriteDirtyFlags.ALL);
    });
});

describe('visualization derived counter', () => {
    it('slot add and remove move the structural version, no-op sizing does not', () => {
        const vis = new TestVisualization();
        const base = vis.structuralVersion;

        vis.setSpriteCount(3);
        expect(vis.structuralVersion).toBe(base + 1);

        vis.setSpriteCount(1);
        expect(vis.structuralVersion).toBe(base + 2);

        vis.createSpriteAtIndex(0);
        expect(vis.structuralVersion).toBe(base + 3);

        vis.setSpriteCount(2);
        expect(vis.structuralVersion).toBe(base + 3);
    });

    it('record bumps, structural changes, and the hand-bump all move the counter', () => {
        const vis = new TestVisualization();
        const initial = vis.updateSpriteCounter;

        vis.setSpriteCount(1);
        expect(vis.updateSpriteCounter).toBe(initial + 1);

        const afterCreate = vis.updateSpriteCounter;

        vis.getSprite(0)!.offsetX = 9;
        expect(vis.updateSpriteCounter).toBe(afterCreate + 1);

        // byte-unchanged subclass idiom for in-place pooled-texture repaints
        const beforeBump = vis.updateSpriteCounter;

        vis.updateSpriteCounter++;
        expect(vis.updateSpriteCounter).toBe(beforeBump + 1);
    });

    it('an untouched visualization holds its counter still', () => {
        const vis = new TestVisualization();

        vis.setSpriteCount(2);
        vis.getSprite(0)!.offsetX = 3;

        const counter = vis.updateSpriteCounter;

        expect(vis.updateSpriteCounter).toBe(counter);
        expect(vis.getSprite(1)).toBeDefined();
        expect(vis.updateSpriteCounter).toBe(counter);
    });
});

describe('ObjectNode class-targeted sync', () => {
    const setup = () => {
        const layer = new RenderLayer({ sortableChildren: false });
        const node = new ObjectNode(layer);
        const projection = IsoProjection.createSceneProjection(64);
        const vis = new TestVisualization();

        vis.setSpriteCount(1);

        const record = vis.getSprite(0)!;

        record.texture = PixiTexture.WHITE;

        node.updateLocation(makeObject(2, 3, 0), projection, 1);
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, true, 0);

        const sprite = node.container.children[0] as Sprite;

        return { node, vis, record, sprite };
    };

    it('transform-only change applies transform and leaves paint untouched', () => {
        const { node, vis, record, sprite } = setup();

        // sentinel: a full rewrite would stomp this back to record.alpha / 255
        sprite.alpha = 0.25;

        record.offsetX = 12;
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0);

        expect(sprite.position.x).toBe(12);
        expect(sprite.alpha).toBe(0.25);
    });

    it('paint-only change applies paint and leaves transform untouched', () => {
        const { node, vis, record, sprite } = setup();

        sprite.position.set(999, 999);

        record.alpha = 128;
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0);

        expect(sprite.alpha).toBeCloseTo(128 / 255);
        expect(sprite.position.x).toBe(999);
    });

    it('idle frame is zero work: early return, no slot writes', () => {
        const { node, vis, sprite } = setup();

        sprite.alpha = 0.25;
        sprite.position.set(999, 999);

        expect(node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0)).toBe(false);
        expect(sprite.alpha).toBe(0.25);
        expect(sprite.position.x).toBe(999);
    });

    it('resolver consulted only on active frames, contentChanged only on sprite changes', () => {
        const layer = new RenderLayer({ sortableChildren: false });
        const calls: boolean[] = [];
        const resolver = {
            resolve: (owner: object, slot: number, texture: Texture, contentChanged: boolean) => {
                calls.push(contentChanged);

                return texture;
            },
            evict: () => undefined,
            releaseNode: () => undefined,
        };
        const node = new ObjectNode(layer, resolver);
        const projection = IsoProjection.createSceneProjection(64);
        const vis = new TestVisualization();

        vis.setSpriteCount(1);
        vis.getSprite(0)!.texture = PixiTexture.WHITE;

        node.updateLocation(makeObject(2, 3, 0), projection, 1);
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, true, 0);

        expect(calls).toEqual([true]);

        // idle avatar: sync early-returns, the resolver never runs (zero blit jobs)
        calls.length = 0;
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0);

        expect(calls).toEqual([]);

        // walking avatar: location moved, sprites did not -> resolve but no re-blit key
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, true, 0);

        expect(calls).toEqual([false]);

        // animation tick: the explicit hand-bump keys exactly one content change
        calls.length = 0;
        vis.updateSpriteCounter++;
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0);

        expect(calls).toEqual([true]);
    });
});

// mutable stand-in for MovingObjectLogic: per-tick location writes with counter bumps
const makeMovingObject = () => {
    const state = { x: 2, y: 3, z: 0, counter: 1 };
    const object = {
        getLocation: () => ({ x: state.x, y: state.y, z: state.z }),
        get updateCounter() {
            return state.counter;
        },
    } as unknown as IRoomObject;

    return { object, state };
};

describe('ObjectNode zIndex memo coalesces depth sorts', () => {
    const setupMover = () => {
        const layer = new RenderLayer({ sortableChildren: false });
        const node = new ObjectNode(layer);
        const projection = IsoProjection.createSceneProjection(64);
        const vis = new TestVisualization();

        vis.setSpriteCount(1);
        vis.getSprite(0)!.texture = PixiTexture.WHITE;

        const { object, state } = makeMovingObject();
        const sync = (moved: boolean) => node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, moved, 0);

        return { node, projection, object, state, sync };
    };

    it('sub-pixel movement never schedules a sort; a pixel move does', () => {
        const { node, projection, object, state, sync } = setupMover();

        expect(sync(node.updateLocation(object, projection, 1))).toBe(true);

        const screenX = node.screenX;
        const screenY = node.screenY;

        // per-tick interpolation that stays on the same rounded pixel
        state.x += 0.0001;
        state.counter++;

        expect(node.updateLocation(object, projection, 1)).toBe(true);
        expect(node.screenX).toBe(screenX);
        expect(node.screenY).toBe(screenY);
        expect(sync(true)).toBe(false);

        // a real pixel move changes the depth key and schedules exactly one sort
        state.x += 0.25;
        state.counter++;

        expect(node.updateLocation(object, projection, 1)).toBe(true);
        expect(node.screenX).not.toBe(screenX);
        expect(sync(true)).toBe(true);

        // settled again: same pixel, no sort
        state.counter++;
        node.updateLocation(object, projection, 1);
        expect(sync(true)).toBe(false);
    });
});

describe('ObjectNode cullArea maintenance', () => {
    it('tracks offsets, texture size, flips, and empties with no visible sprites', () => {
        const layer = new RenderLayer({ sortableChildren: false });
        const node = new ObjectNode(layer);
        const projection = IsoProjection.createSceneProjection(64);
        const vis = new TestVisualization();

        vis.setSpriteCount(1);

        const record = vis.getSprite(0)!;

        record.texture = PixiTexture.WHITE;
        record.offsetX = -5;
        record.offsetY = 3;

        node.updateLocation(makeObject(2, 3, 0), projection, 1);
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, true, 0);

        const area = node.container.cullArea!;
        const w = PixiTexture.WHITE.width;
        const h = PixiTexture.WHITE.height;

        expect({ x: area.x, y: area.y, width: area.width, height: area.height })
            .toEqual({ x: -5, y: 3, width: w, height: h });

        // flipH renders left of the offset (scale -1); the AABB must follow
        record.flipH = true;
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0);

        expect(area.x).toBe(-5 - w);
        expect(area.width).toBe(w);

        // no visible sprites: empty rect, which pixi's intersects() treats as cull-away
        record.visible = false;
        node.sync(vis.sprites, vis.instanceId, vis.updateSpriteCounter, false, 0);

        expect(area.width).toBe(0);
        expect(area.height).toBe(0);
    });
});
