import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type BadgeData = {
    id: number;
    code: string;
    ownerCount: number;
    rarity: number;
};

/** AS3 badge records end with owner count, then rarity. */
export const parseBadge = (wrapper: IMessageDataWrapper): BadgeData => ({
    id: wrapper.readInt(),
    code: wrapper.readString(),
    ownerCount: wrapper.readInt(),
    rarity: wrapper.readInt(),
});
