import type {
    PurchaseFromCatalogV2ComposerType,
    PurchaseCatalogGiftV2ComposerType,
    OpenCatalogGiftV2ComposerType,
} from '@nitrodevco/nitro-packets';

import { readTabValue, writeTabValue } from '#base/runtime/session/tabStorage';

export type PendingCatalogCommand =
    | (PurchaseFromCatalogV2ComposerType & { kind?: 'purchase' })
    | (PurchaseCatalogGiftV2ComposerType & { kind: 'gift' })
    | (OpenCatalogGiftV2ComposerType & { kind: 'openGift' });
export type GiftCardDraft = Omit<
    PurchaseCatalogGiftV2ComposerType,
    'offerId' | 'extraParam' | 'requestId'
>;

function record(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function integer(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value);
}

function decode(value: unknown): PendingCatalogCommand | undefined {
    if (
        !record(value) ||
        typeof value.requestId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            value.requestId,
        )
    )
        return;
    const { requestId } = value;
    if (value.kind === 'openGift')
        return integer(value.wrapperId) && value.wrapperId > 0
            ? { kind: 'openGift', requestId, wrapperId: value.wrapperId }
            : undefined;
    if (
        !integer(value.offerId) ||
        value.offerId <= 0 ||
        typeof value.extraParam !== 'string'
    )
        return;
    const { offerId, extraParam } = value;
    if (value.kind === 'gift') {
        const { recipient, message, wrapSpriteId, box, ribbon, showSender } = value;
        if (
            typeof recipient !== 'string' ||
            !recipient.trim() ||
            recipient.length > 32 ||
            typeof message !== 'string' ||
            message.length > 140 ||
            !integer(wrapSpriteId) ||
            !integer(box) ||
            !integer(ribbon) ||
            typeof showSender !== 'boolean'
        )
            return;
        return {
            kind: 'gift',
            requestId,
            offerId,
            extraParam,
            recipient,
            message,
            wrapSpriteId,
            box,
            ribbon,
            showSender,
        };
    }
    // Older tabs saved ordinary purchases before commands had a discriminator.
    if (
        (value.kind === undefined || value.kind === 'purchase') &&
        integer(value.quantity) &&
        value.quantity > 0 &&
        !('recipient' in value)
    )
        return { requestId, offerId, extraParam, quantity: value.quantity };
}

// Keep the command in memory too when the browser denies session storage.
const pending = new Map<string, PendingCatalogCommand>();

export const purchaseScope = (serverUrl: string, playerId: number): string =>
    JSON.stringify([serverUrl, playerId]);

export const savePurchase = (scope: string, command: PendingCatalogCommand): void => {
    pending.set(scope, command);
    writeTabValue('catalogPurchase', JSON.stringify(command), scope);
};

export const forgetPurchase = (scope: string): void => {
    pending.delete(scope);
    writeTabValue('catalogPurchase', undefined, scope);
};

export const readPurchase = (scope: string): PendingCatalogCommand | undefined => {
    const live = pending.get(scope);
    if (live) return live;
    const stored = readTabValue('catalogPurchase', scope);
    if (!stored) return undefined;
    try {
        const command = decode(JSON.parse(stored));
        if (command) {
            pending.set(scope, command);
            return command;
        }
    } catch {
        // Incomplete or obsolete tab storage cannot describe a purchase.
    }
    forgetPurchase(scope);
    return undefined;
};
