import { Vector3d } from '@nitrodevco/nitro-api';
import type { IRoomFloorItem, IRoomWallItem } from '@nitrodevco/nitro-packets';
import {
    DiceValueMessage,
    GuildFurniContextMenuInfoMessage,
    NotificationDialogMessage,
    PresentOpenedMessage,
    FurnitureAliasesMessage,
    ItemAddMessage,
    ItemDataUpdateMessage,
    ItemRemoveMessage,
    ItemsMessage,
    ItemsStateUpdateMessage,
    ItemStateUpdateMessage,
    ItemUpdateMessage,
    ObjectAddMessage,
    ObjectDataUpdateMessage,
    ObjectRemoveMessage,
    ObjectRemoveMultipleMessage,
    ObjectsDataUpdateMessage,
    ObjectsMessage,
    ObjectUpdateMessage,
    OneWayDoorStatusMessage,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { GetRoomContentLoader } from '@nitrodevco/nitro-renderer';

import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { listen } from '#base/runtime/net/listen.svelte';

import { room } from '../room.state.svelte';
import { roomGuildFurniture } from '../roomGuildFurniture.state.svelte';
import { roomPresent } from '../roomPresent.state.svelte';

/*
 * Floor and wall furniture. Every write goes through room.withFurniData() so items
 * arriving before furnidata is parsed are replayed rather than dropped.
 */

const addFloorItem = (stage: RoomStage, item: IRoomFloorItem): void => {
    stage.update.addFloorItem(
        item.objectId,
        item.spriteId,
        item.spriteName || undefined,
        new Vector3d(item.x, item.y, item.z),
        new Vector3d(item.rotation),
        item.stuffData.state,
        item.stuffData,
        item.extra,
        item.expires,
        item.usagePolicy,
        item.ownerId,
        item.ownerName,
        item.stackHeight,
    );
};

const addWallItem = (stage: RoomStage, item: IRoomWallItem): void => {
    stage.update.addWallItem(
        item.objectId,
        item.spriteId,
        item.wallPosition,
        item.state,
        item.data,
        item.expires,
        item.usagePolicy,
        item.ownerId,
        item.ownerName,
    );
};

export const roomFurnitureHandler = (): void => {
    // Aliases are loader-global, not room-scoped: they apply even with no room open,
    // so this one deliberately does not go through withFurniData().
    listen(FurnitureAliasesMessage, data => {
        const loader = GetRoomContentLoader();

        for (const entry of data.aliases)
            loader.setAssetAliasName(entry.alias, entry.original);
    });

    listen(GuildFurniContextMenuInfoMessage, data => roomGuildFurniture.receive(data));

    // ---- floor items ----

    listen(ObjectsMessage, data =>
        room.withFurniData(stage => {
            for (const item of data.floorItems) addFloorItem(stage, item);
        }),
    );

    listen(ObjectAddMessage, data =>
        room.withFurniData(stage => addFloorItem(stage, data.floorItem)),
    );

    listen(ObjectUpdateMessage, data =>
        room.withFurniData(stage => {
            const item = data.floorItem;

            stage.update.updateFloorItem(
                item.objectId,
                new Vector3d(item.x, item.y, item.z),
                new Vector3d(item.rotation),
                item.stuffData.state,
                item.stuffData,
                item.extra,
            );
        }),
    );

    listen(ObjectDataUpdateMessage, data =>
        room.withFurniData(stage => {
            stage.update.updateFloorItem(
                data.objectId,
                undefined,
                undefined,
                data.stuffData.state,
                data.stuffData,
            );
        }),
    );

    listen(ObjectsDataUpdateMessage, data =>
        room.withFurniData(stage => {
            for (const entry of data.stuffDatas) {
                stage.update.updateFloorItem(
                    entry.objectId,
                    undefined,
                    undefined,
                    entry.stuffData.state,
                    entry.stuffData,
                );
            }
        }),
    );

    listen(ObjectRemoveMessage, data =>
        room.withFurniData(stage => {
            if (!roomPresent.animateRemoval(stage, data.objectId, data.delay))
                stage.update.removeFloorItem(data.objectId);
        }),
    );

    listen(PresentOpenedMessage, data => roomPresent.opened(data));
    listen(NotificationDialogMessage, data => {
        if (data.type === 'gift.open.failed')
            roomPresent.failed(Number(data.parameters.objectId));
    });

    listen(ObjectRemoveMultipleMessage, data =>
        room.withFurniData(stage => {
            for (const objectId of data.objectIds)
                stage.update.removeFloorItem(objectId);
        }),
    );

    // ---- floor item value pushes (no stuff data on the wire) ----

    listen(DiceValueMessage, data =>
        room.withFurniData(stage =>
            stage.update.updateFloorItemValue(data.furniId, data.value),
        ),
    );

    listen(OneWayDoorStatusMessage, data =>
        room.withFurniData(stage =>
            stage.update.updateFloorItemValue(data.furniId, data.status),
        ),
    );

    // ---- wall items ----

    listen(ItemsMessage, data =>
        room.withFurniData(stage => {
            for (const item of data.wallItems) addWallItem(stage, item);
        }),
    );

    listen(ItemAddMessage, data =>
        room.withFurniData(stage => addWallItem(stage, data.wallItem)),
    );

    listen(ItemUpdateMessage, data =>
        room.withFurniData(stage => {
            const item = data.wallItem;

            stage.update.updateWallItem(
                item.objectId,
                item.wallPosition,
                item.state,
                item.data,
            );
        }),
    );

    // stuff data only; the state pair below is the one that also moves the visual state
    listen(ItemDataUpdateMessage, data =>
        room.withFurniData(stage =>
            stage.update.updateWallItemData(data.objectId, data.state),
        ),
    );

    listen(ItemStateUpdateMessage, data =>
        room.withFurniData(stage => {
            stage.update.updateWallItemState(data.objectId, data.state, data.data);
        }),
    );

    listen(ItemsStateUpdateMessage, data =>
        room.withFurniData(stage => {
            for (const update of data.updates)
                stage.update.updateWallItemState(
                    update.objectId,
                    update.state,
                    update.data,
                );
        }),
    );

    listen(ItemRemoveMessage, data =>
        room.withFurniData(stage => stage.update.removeWallItem(data.objectId)),
    );

    // Drains everything held back above; after this the queue stays empty.
    $effect(() => {
        if (!furniData.isReady) return;

        room.flushPendingFurniture();
    });
};
