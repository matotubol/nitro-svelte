import type { FurnitureSpecialType } from '../enum/FurnitureSpecialType';
import type { FurnitureTypeEnum } from '../enum/FurnitureTypeEnum';
import type { IObjectData } from '../../room/object/data/IObjectData';

/** Furniture in a trade, usable by a client or headless trading consumer. */
export interface ITradingItem {
    /** Signed inventory ID, used by both add and remove commands. */
    readonly itemId: number;
    /** Room-object reference; differs from the signed inventory ID for wall items. */
    readonly roomItemId: number;
    readonly type: FurnitureTypeEnum;
    readonly spriteId: number;
    readonly category: FurnitureSpecialType;
    readonly stuffData: IObjectData;
    readonly isGroupable: boolean;
    readonly isTradeable: boolean;
    readonly isWallItem: boolean;
    readonly extra: number;
    readonly creationDay: number;
    readonly creationMonth: number;
    readonly creationYear: number;
}
