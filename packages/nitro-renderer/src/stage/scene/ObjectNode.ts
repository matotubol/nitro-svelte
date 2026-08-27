import type { IRoomObject, IRoomObjectSprite } from '@nitrodevco/nitro-api';
import type { RenderLayer } from 'pixi.js';
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';

import type { IsoProjection, IsoVec3 } from '../coords/IsoProjection';
import { warmHitmask } from '../gpu/AlphaHitmapCache';
import type { GpuService } from '../gpu/GpuService';
import { objectDepthKey, spriteDepthKey } from './DepthKey';
import { type ChangeTrackedSprite, setHitRef, SpriteDirtyFlags, type SpriteTextureResolver } from './NodeContract';

// per-slot memo so clean records skip all property writes (record version contract)
type SlotState = {
    recordId: number;
    recordVersion: number;
    zIndex: number;
    // live record ref for the Picker (tag/alphaTolerance/offsets read at event time)
    record: IRoomObjectSprite | null;
};

// Retained pixi node for one room object: transform-only container + pooled child
// sprites diffed from the visualization's IRoomObjectSprite records. Sprites also
// attach to the shared depth RenderLayer; cross-object order comes from DepthKey only.
export class ObjectNode {
    public readonly container: Container;
    // owning object + category for the Picker's sprite -> object resolution (M4)
    public owner: { object: IRoomObject; category: number } | null = null;

    private _layer: RenderLayer;
    private _sprites: Sprite[] = [];
    private _slots: SlotState[] = [];
    private _visibleCount = 0;

    // location memo (RoomObjectLocationCacheItem port): projection-epoch + updateCounter keyed
    private _locX = 0; private _locY = 0; private _locZ = 0;
    private _screenX = 0; private _screenY = 0; private _screenZ = 0;
    private _geometryUpdateId = -1;
    private _objectUpdateId = -1;

    private _lastVisInstanceId = -1;
    private _lastSpriteCounter = -1;
    private _lastOrderBase = -1;
    private _objectKey = 0;
    private _scratch: IsoVec3 = { x: 0, y: 0, z: 0 };
    // optional per-slot texture indirection; unused since avatar textures became host-owned
    private _textures: SpriteTextureResolver | undefined;

    // local-space AABB maintained by sync; the Culler tests it in place of getGlobalBounds
    private _cullArea = new Rectangle();

    constructor(layer: RenderLayer, textures?: SpriteTextureResolver) {
        this._layer = layer;
        this._textures = textures;
        this.container = new Container();
        // whole-object culling; the Culler must not measure each pooled sprite
        this.container.cullable = true;
        this.container.cullableChildren = false;
        this.container.cullArea = this._cullArea;
    }

    public get visibleCount(): number {
        return this._visibleCount;
    }

    // record backing a visible slot; null outside the visible range
    public hitRecord(slot: number): IRoomObjectSprite | null {
        return (slot < this._visibleCount) ? (this._slots[slot]?.record ?? null) : null;
    }

    public get screenX(): number {
        return this._screenX;
    }

    public get screenY(): number {
        return this._screenY;
    }

    // legacy updateLocation: smooth screen x/y (rounded), depth from the ROUNDED tile
    public updateLocation(object: IRoomObject, projection: IsoProjection, geometryUpdateId: number): boolean {
        let locationChanged = false;

        const location = object.getLocation();

        if ((geometryUpdateId !== this._geometryUpdateId) || (object.updateCounter !== this._objectUpdateId)) {
            this._objectUpdateId = object.updateCounter;

            if (
                (geometryUpdateId !== this._geometryUpdateId) ||
                (location.x !== this._locX) || (location.y !== this._locY) || (location.z !== this._locZ)
            ) {
                this._geometryUpdateId = geometryUpdateId;
                this._locX = location.x;
                this._locY = location.y;
                this._locZ = location.z;

                locationChanged = true;
            }
        }

        if (locationChanged) {
            projection.getScreenPosition(location.x, location.y, location.z, this._scratch);

            const screenX = Math.round(this._scratch.x);
            const screenY = Math.round(this._scratch.y);

            let screenZ = this._scratch.z;

            const roundX = Math.round(location.x);
            const roundY = Math.round(location.y);

            if ((roundX !== location.x) || (roundY !== location.y)) {
                projection.getScreenPosition(roundX, roundY, location.z, this._scratch);

                screenZ = this._scratch.z;
            }

            this._screenX = screenX;
            this._screenY = screenY;
            this._screenZ = screenZ;
            this._objectKey = objectDepthKey(screenZ, screenX);

            this.container.position.set(screenX, screenY);
        }

        return locationChanged;
    }

    // diff the record list onto pooled sprites; returns true when depth keys changed
    public sync(records: IRoomObjectSprite[], visInstanceId: number, spriteCounter: number, locationChanged: boolean, orderBase: number): boolean {
        const visChanged = (visInstanceId !== this._lastVisInstanceId) || (spriteCounter !== this._lastSpriteCounter);
        const orderChanged = (orderBase !== this._lastOrderBase);

        if (!visChanged && !locationChanged && !orderChanged) return false;

        this._lastVisInstanceId = visInstanceId;
        this._lastSpriteCounter = spriteCounter;
        this._lastOrderBase = orderBase;

        let slot = 0;
        let depthDirty = false;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        for (const record of records) {
            if (!record || !record.visible) continue;

            let texture = record.texture;

            if (!texture || !texture.source) continue;

            // resolver hook: lets an installed resolver substitute record textures per slot
            if (this._textures) texture = this._textures.resolve(this, slot, texture, visChanged);

            let sprite = this._sprites[slot];
            let state = this._slots[slot];

            if (!sprite) {
                sprite = new Sprite(Texture.EMPTY);

                this.container.addChild(sprite);
                this._layer.attach(sprite);
                setHitRef(sprite, { kind: 'object', node: this, slot });

                state = { recordId: -1, recordVersion: -1, zIndex: NaN, record: null };

                this._sprites[slot] = sprite;
                this._slots[slot] = state;

                depthDirty = true;
            }

            state.record = record;

            // which property classes to apply: tracked records hand over their dirty
            // bits; plain records (test fakes) fall back to a full apply on any change
            const tracked = record as Partial<ChangeTrackedSprite>;

            let changed = 0;

            if (state.recordId !== record.id) {
                changed = SpriteDirtyFlags.ALL;

                tracked.consumeDirty?.();
            } else if (state.recordVersion !== record.updateCounter) {
                changed = tracked.consumeDirty?.() ?? SpriteDirtyFlags.ALL;
            }

            // texture drift: the resolver can re-lease without a record bump
            if (sprite.texture !== texture) changed |= SpriteDirtyFlags.TEXTURE;

            state.recordId = record.id;
            state.recordVersion = record.updateCounter;

            if (changed) {
                if (changed & SpriteDirtyFlags.TEXTURE) {
                    sprite.texture = texture;

                    // warm the hit mask at add/swap so first hover rarely sees 'pending'
                    warmHitmask(texture);
                }

                if (changed & SpriteDirtyFlags.TRANSFORM) {
                    sprite.position.set(record.offsetX, record.offsetY);
                    sprite.scale.set(record.flipH ? -1 : 1, record.flipV ? -1 : 1);
                }

                if (changed & SpriteDirtyFlags.PAINT) {
                    sprite.alpha = record.alpha / 255;
                    sprite.tint = record.color;
                    sprite.blendMode = record.blendMode;
                }

                // separate class: pixi's set filters allocates per assignment, and an
                // empty-to-empty write would still create a FilterEffect per sprite
                if (changed & SpriteDirtyFlags.FILTERS) {
                    if (record.filters.length || sprite.filters?.length) sprite.filters = record.filters;
                }

                // DEPTH lands via the zIndex recompute below; HIT is read live by the
                // Picker; VISIBILITY is the slot filter itself; META has no scene form
                sprite.visible = true;
            }

            const zIndex = -spriteDepthKey(this._objectKey, record.relativeDepth, orderBase + slot);

            if (zIndex !== state.zIndex) {
                state.zIndex = zIndex;
                sprite.zIndex = zIndex;

                depthDirty = true;
            }

            // local extents match the rendered quad: position (offset), scale sign (flip)
            const left = record.offsetX - (record.flipH ? texture.width : 0);
            const top = record.offsetY - (record.flipV ? texture.height : 0);

            if (left < minX) minX = left;
            if (top < minY) minY = top;
            if ((left + texture.width) > maxX) maxX = left + texture.width;
            if ((top + texture.height) > maxY) maxY = top + texture.height;

            slot++;
        }

        if (slot > 0) {
            this._cullArea.x = minX;
            this._cullArea.y = minY;
            this._cullArea.width = maxX - minX;
            this._cullArea.height = maxY - minY;
        } else {
            // empty rect never intersects: a spriteless node culls away like before
            this._cullArea.x = 0;
            this._cullArea.y = 0;
            this._cullArea.width = 0;
            this._cullArea.height = 0;
        }

        if (slot !== this._visibleCount) depthDirty = true;

        // pooled extras stay attached but hidden; the layer skips non-renderable children
        for (let i = slot; i < this._visibleCount; i++) {
            const sprite = this._sprites[i];
            const state = this._slots[i];

            if (sprite) {
                sprite.visible = false;
                sprite.texture = Texture.EMPTY;
            }

            if (state) {
                state.recordId = -1;
                state.recordVersion = -1;
                state.record = null;
            }

            this._textures?.evict(this, i);
        }

        this._visibleCount = slot;

        return depthDirty;
    }

    // teardown: detach from the layer now, destroy pixi objects next reclaim; the
    // sprites' textures are shared asset textures and are never destroyed here
    public dispose(gpu: GpuService): void {
        for (const sprite of this._sprites) this._layer.detach(sprite);

        this._textures?.releaseNode(this);

        this._sprites = [];
        this._slots = [];
        this._visibleCount = 0;
        this.owner = null;

        this.container.removeFromParent();
        gpu.reclaimTree(this.container);
    }
}
