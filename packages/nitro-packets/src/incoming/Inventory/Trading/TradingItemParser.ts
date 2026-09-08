import { FurnitureTypeEnum, GetObjectDataFromWrapper } from '@nitrodevco/nitro-api';
import type { IMessageDataWrapper, ITradingItem } from '@nitrodevco/nitro-api';

/** AS3 §_-vf§.§_-X12§: this record differs from the inventory-list record. */
export const parseTradingItem = (wrapper: IMessageDataWrapper): ITradingItem => {
    const itemId = wrapper.readInt();
    const type = wrapper.readString().toLowerCase();
    if (type !== FurnitureTypeEnum.Floor && type !== FurnitureTypeEnum.Wall)
        throw new Error(`Unsupported trading furniture type: ${type}`);
    const roomItemId = wrapper.readInt();
    const spriteId = wrapper.readInt();
    const category = wrapper.readInt();
    const isGroupable = wrapper.readBoolean();
    const stuffData = GetObjectDataFromWrapper(wrapper);
    const creationDay = wrapper.readInt();
    const creationMonth = wrapper.readInt();
    const creationYear = wrapper.readInt();
    const extra = type === FurnitureTypeEnum.Floor ? wrapper.readInt() : -1;
    return {
        itemId,
        roomItemId,
        type,
        spriteId,
        category,
        isGroupable,
        stuffData,
        creationDay,
        creationMonth,
        creationYear,
        extra,
        isWallItem: type === FurnitureTypeEnum.Wall,
        isTradeable: true,
    };
};
