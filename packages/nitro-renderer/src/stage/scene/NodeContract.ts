import type { Texture } from 'pixi.js';

// The ObjectNode contract in one place: change-tracked records (what to re-apply),
// texture resolution (pooled-texture quarantine), and hit back-refs (Picker walk).
export { type ChangeTrackedSprite, SpriteDirtyFlags } from '../../room/object/visualization/RoomObjectSprite';
export { getHitRef, setHitRef, type SpriteHitRef } from './HitRef';

// scene-side texture hook ObjectNode calls; ObjectNode never sees leases or pools
export type SpriteTextureResolver = {
    resolve(node: object, slot: number, texture: Texture, contentChanged: boolean): Texture;
    evict(node: object, slot: number): void;
    releaseNode(node: object): void;
};
