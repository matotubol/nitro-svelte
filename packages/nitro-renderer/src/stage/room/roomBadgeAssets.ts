import {
    NitroLogger,
    RoomObjectBadgeAssetEvent,
    type IRoomObject,
} from '@nitrodevco/nitro-api';
import { Sprite, type Texture } from 'pixi.js';

import { GetAssetManager } from '../../assets';
import { ObjectGroupBadgeUpdateMessage } from '../../room/messages';
import { TextureUtils } from '../../utils/TextureUtils';
import type { RoomEventBus } from './RoomEventBus';
import type { RoomObjectEntry } from './RoomObjectRegistry';

async function loadBadge(url: string): Promise<Texture | undefined> {
    const assets = GetAssetManager();
    const cached = assets.getTexture(url);
    if (cached) return cached;
    return (await assets.downloadAsset(url)) ? assets.getTexture(url) : undefined;
}

function halfSize(texture: Texture): Texture {
    const target = TextureUtils.createRenderTexture(
        Math.max(1, Math.ceil(texture.width / 2)),
        Math.max(1, Math.ceil(texture.height / 2)),
    );
    if (!target) throw new Error('Could not allocate a small badge texture.');
    const sprite = new Sprite(texture);
    try {
        sprite.scale.set(0.5);
        return TextureUtils.writeToTexture(sprite, target);
    } catch (error) {
        TextureUtils.destroyTexture(target);
        throw error;
    } finally {
        sprite.destroy();
    }
}

/** The same room bus and per-object asset collection serve detached catalog previews
 * and placed cases. The URL texture is borrowed; the instance owns its half-size copy. */
export function registerRoomBadgeAssets(
    bus: RoomEventBus,
    registry: {
        getByInstanceId(
            id: number,
        ): Pick<RoomObjectEntry, 'assetShim' | 'object'> | undefined;
    },
    urlTemplate: string,
    load = loadBadge,
    smallTexture = halfSize,
): void {
    const current = new WeakMap<IRoomObject, { name: string }>();
    bus.on('object-badge-asset', event => {
        if (event.type !== RoomObjectBadgeAssetEvent.LOAD_BADGE || event.groupBadge)
            return;
        const object = event.object;
        const entry = registry.getByInstanceId(object.instanceId);
        const shim = entry?.assetShim;
        if (!shim || entry.object !== object) return;
        const previous = current.get(object);
        const name = 'badge_' + event.badgeId;
        if (previous?.name === name && shim.getAsset(name)) {
            entry.object.logic?.processUpdateMessage(
                new ObjectGroupBadgeUpdateMessage(event.badgeId, name),
            );
            return;
        }
        if (previous) {
            shim.disposeAsset(previous.name);
            shim.disposeAsset(previous.name + '_32');
        }
        const request = { name };
        current.set(object, request);
        if (!event.badgeId) return;
        const url = urlTemplate.replace(
            '%badgename%',
            encodeURIComponent(event.badgeId),
        );
        void load(url)
            .then(texture => {
                if (
                    !texture ||
                    current.get(object) !== request ||
                    registry.getByInstanceId(object.instanceId)?.assetShim !== shim
                )
                    return;
                const small = smallTexture(texture);
                if (
                    !shim.addAsset(name + '_32', small, 0, 0, false, false, false, true)
                ) {
                    TextureUtils.destroyTexture(small);
                    return;
                }
                shim.addAsset(name, texture, 0, 0, false, false, false, true);
                entry.object.logic?.processUpdateMessage(
                    new ObjectGroupBadgeUpdateMessage(event.badgeId, name),
                );
            })
            .catch((error: unknown) =>
                NitroLogger.warn('Badge display image', event.badgeId, error),
            );
    });
}
