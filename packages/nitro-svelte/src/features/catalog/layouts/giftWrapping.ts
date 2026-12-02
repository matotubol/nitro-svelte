import type { GiftWrappingConfigurationEventMessageType } from '@nitrodevco/nitro-packets';
import type { GiftCardDraft } from '../catalogPendingPurchase';

export const VALENTINES_BOX = 8;
export const NO_DECORATION = 10;

export function isGiftWrappingOffered(
    config: GiftWrappingConfigurationEventMessageType | null | undefined,
    selection: Pick<GiftCardDraft, 'wrapSpriteId' | 'box' | 'ribbon'>,
): boolean {
    if (!config?.enabled) return false;
    const { wrapSpriteId, box, ribbon } = selection;
    if (config.defaultSprites.includes(wrapSpriteId)) return box === 0 && ribbon === 0;
    return (
        config.price === 0 &&
        config.wrappingSprites.includes(wrapSpriteId) &&
        config.boxes.includes(box) &&
        config.ribbons.includes(ribbon) &&
        (box !== VALENTINES_BOX || ribbon === NO_DECORATION)
    );
}
