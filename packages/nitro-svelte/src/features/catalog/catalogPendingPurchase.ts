import type { PurchaseFromCatalogV2ComposerType } from '@nitrodevco/nitro-packets';

import { readTabValue, writeTabValue } from '#base/runtime/session/tabStorage';

// Keep the command in memory too when the browser denies session storage.
const pending = new Map<string, PurchaseFromCatalogV2ComposerType>();

export const purchaseScope = (serverUrl: string, playerId: number): string =>
    JSON.stringify([serverUrl, playerId]);

export const savePurchase = (
    scope: string,
    command: PurchaseFromCatalogV2ComposerType,
): void => {
    pending.set(scope, command);
    writeTabValue('catalogPurchase', JSON.stringify(command), scope);
};

export const forgetPurchase = (scope: string): void => {
    pending.delete(scope);
    writeTabValue('catalogPurchase', undefined, scope);
};

export const readPurchase = (
    scope: string,
): PurchaseFromCatalogV2ComposerType | undefined => {
    const live = pending.get(scope);
    if (live) return live;
    const stored = readTabValue('catalogPurchase', scope);
    if (!stored) return undefined;
    try {
        const value: unknown = JSON.parse(stored);
        if (
            typeof value === 'object' &&
            value !== null &&
            'requestId' in value &&
            typeof value.requestId === 'string' &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                value.requestId,
            ) &&
            'offerId' in value &&
            typeof value.offerId === 'number' &&
            Number.isSafeInteger(value.offerId) &&
            value.offerId > 0 &&
            'quantity' in value &&
            typeof value.quantity === 'number' &&
            Number.isSafeInteger(value.quantity) &&
            value.quantity > 0 &&
            'extraParam' in value &&
            typeof value.extraParam === 'string'
        ) {
            const command = {
                requestId: value.requestId,
                offerId: value.offerId,
                extraParam: value.extraParam,
                quantity: value.quantity,
            };
            pending.set(scope, command);
            return command;
        }
    } catch {
        // Incomplete or obsolete tab storage cannot describe a purchase.
    }
    forgetPurchase(scope);
    return undefined;
};
