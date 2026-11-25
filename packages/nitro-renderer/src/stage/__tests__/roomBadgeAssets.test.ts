import {
    RoomObjectBadgeAssetEvent,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';
import { expect, it, vi } from 'vitest';

import { GraphicAssetCollection } from '../../assets/GraphicAssetCollection';
import { RoomObject } from '../../room/object/RoomObject';
import { FurnitureBadgeDisplayLogic } from '../../room/object/logic/furniture/FurnitureBadgeDisplayLogic';
import { DynamicTextureRegistry } from '../adapters/DynamicTextureRegistry';
import { GpuService } from '../gpu/GpuService';
import { registerRoomBadgeAssets } from '../room/roomBadgeAssets';
import { RoomEventBus } from '../room/RoomEventBus';

it('applies only the current badge and releases both scales on clear or teardown', async () => {
    const room = new RoomEventBus();
    const object = new RoomObject(1, 1, 'case');
    object.setLogic(new FurnitureBadgeDisplayLogic());
    const assets = new DynamicTextureRegistry(new GpuService());
    const base = new GraphicAssetCollection({ type: 'case' }, undefined, undefined);
    const shim = assets.wrap(base, object.instanceId);
    const entry = { object, assetShim: shim };
    let live = true;
    const registry = { getByInstanceId: () => (live ? entry : undefined) };
    const first = Promise.withResolvers<Texture>();
    const last = Promise.withResolvers<Texture>();
    const load = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockResolvedValueOnce(Texture.WHITE)
        .mockReturnValueOnce(last.promise);
    const small = vi.fn(() => Texture.WHITE);
    registerRoomBadgeAssets(room, registry, '/badge/%badgename%.gif', load, small);
    const select = (code: string) =>
        room.emit(
            'object-badge-asset',
            new RoomObjectBadgeAssetEvent(
                RoomObjectBadgeAssetEvent.LOAD_BADGE,
                object,
                code,
                false,
            ),
        );

    select('A');
    select('B');
    await Promise.resolve();
    first.resolve(Texture.WHITE);
    await first.promise;
    expect(object.model.getValue(RoomObjectVariableEnum.FurnitureBadgeAssetName)).toBe(
        'badge_B',
    );
    expect(shim.getAsset('badge_B_32')?.texture).toBe(Texture.WHITE);
    expect(shim.getAsset('badge_A')).toBeUndefined();
    expect(assets.size).toBe(2);
    select('');
    expect(assets.size).toBe(0);
    select('C');
    live = false;
    shim.teardown();
    last.resolve(Texture.WHITE);
    await last.promise;
    expect(assets.size).toBe(0);
    expect(small).toHaveBeenCalledTimes(1);
    expect(Texture.WHITE.destroyed).toBe(false);
});
