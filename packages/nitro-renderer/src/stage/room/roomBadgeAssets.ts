import {
    type IRoomObject,
    NitroLogger,
    RoomObjectBadgeAssetEvent,
} from '@nitrodevco/nitro-api';
import { Sprite, Texture } from 'pixi.js';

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

function copyBadge(texture: Texture, scale: number): Texture {
    const target = TextureUtils.createRenderTexture(
        Math.max(1, Math.ceil(texture.width * scale)),
        Math.max(1, Math.ceil(texture.height * scale)),
    );
    if (!target) throw new Error('Could not allocate a small badge texture.');
    const sprite = new Sprite(texture);
    try {
        sprite.scale.set(scale);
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
    urlTemplate: string | undefined,
    load = loadBadge,
    smallTexture = (texture: Texture) => copyBadge(texture, 0.5),
    groupBadgeSource?: (code: string) => Promise<HTMLCanvasElement | undefined>,
    fromCanvas = (canvas: HTMLCanvasElement): Texture => {
        const source = Texture.from(canvas, true);
        try {
            return copyBadge(source, 1);
        } finally {
            TextureUtils.destroyTexture(source);
        }
    },
): void {
    const current = new WeakMap<IRoomObject, { name: string; loading: boolean }>();
    bus.on('object-badge-asset', event => {
        if (event.type !== RoomObjectBadgeAssetEvent.LOAD_BADGE) return;
        const object = event.object;
        const entry = registry.getByInstanceId(object.instanceId);
        const shim = entry?.assetShim;
        if (!shim || entry.object !== object) return;
        const previous = current.get(object);
        const name = 'badge_' + event.badgeId;
        if (previous?.name === name && previous.loading) return;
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
        const request = { name, loading: false };
        current.set(object, request);
        if (!event.badgeId) return;
        const image = event.groupBadge
            ? groupBadgeSource?.(event.badgeId)
            : urlTemplate &&
              load(
                  urlTemplate.replace('%badgename%', encodeURIComponent(event.badgeId)),
              );
        if (!image) return;
        request.loading = true;
        void image
            .then(asset => {
                if (
                    !asset ||
                    current.get(object) !== request ||
                    registry.getByInstanceId(object.instanceId)?.assetShim !== shim
                )
                    return;
                const owned = !(asset instanceof Texture);
                const texture = asset instanceof Texture ? asset : fromCanvas(asset);
                let installed = false;
                try {
                    const small = smallTexture(texture);
                    if (
                        !shim.addAsset(
                            name + '_32',
                            small,
                            0,
                            0,
                            false,
                            false,
                            false,
                            true,
                        )
                    ) {
                        TextureUtils.destroyTexture(small);
                        return;
                    }
                    installed = !!shim.addAsset(
                        name,
                        texture,
                        0,
                        0,
                        false,
                        false,
                        false,
                        true,
                    );
                    if (!installed) {
                        shim.disposeAsset(name + '_32');
                        return;
                    }
                } finally {
                    if (owned && !installed) TextureUtils.destroyTexture(texture);
                }
                entry.object.logic?.processUpdateMessage(
                    new ObjectGroupBadgeUpdateMessage(event.badgeId, name),
                );
            })
            .catch((error: unknown) =>
                NitroLogger.warn('Badge display image', event.badgeId, error),
            )
            .finally(() => {
                request.loading = false;
            });
    });
}
