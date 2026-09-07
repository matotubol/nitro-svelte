import { FurnitureSpecialType } from '@nitrodevco/nitro-api';
import type { ProductPreviewContent } from '@nitrodevco/nitro-renderer';
import type { InventoryItem } from './inventoryItem';

/** FurniView: preview the owned instance, never try clothing on the avatar. */
export function inventoryPreviewContent(
    item: InventoryItem | undefined,
    planes = { floor: '101', wall: '101', landscape: '1.1' },
    landscapeWindowId?: number,
): ProductPreviewContent | undefined {
    if (!item) return;
    const extraParam = item.stuffData.getLegacyString();
    const roomStyle = { ...planes, wallsVisible: item.isWallItem };
    // These are the inventory category codes, not furnidata's classification string.
    if (
        [
            FurnitureSpecialType.WallPaper,
            FurnitureSpecialType.Floor,
            FurnitureSpecialType.Landscape,
        ].includes(item.category)
    ) {
        return {
            kind: 'surface',
            floor:
                item.category === FurnitureSpecialType.Floor
                    ? extraParam
                    : planes.floor,
            wall:
                item.category === FurnitureSpecialType.WallPaper
                    ? extraParam
                    : planes.wall,
            landscape:
                item.category === FurnitureSpecialType.Landscape
                    ? extraParam
                    : planes.landscape,
            windowClassId:
                item.category === FurnitureSpecialType.Landscape
                    ? landscapeWindowId
                    : undefined,
            roomStyle: { ...roomStyle, wallsVisible: true },
        };
    }
    return {
        kind: item.isWallItem ? 'wall' : 'floor',
        classId: item.spriteId,
        extraParam,
        objectData: item.stuffData,
        extra: item.extra,
        roomStyle,
        automaticStateChange: false,
    };
}
