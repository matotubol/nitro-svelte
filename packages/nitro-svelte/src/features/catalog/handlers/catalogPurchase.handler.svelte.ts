import {
    NotEnoughBalanceMessage,
    PurchaseErrorMessage,
    PurchaseNotAllowedMessage,
    PurchaseOKMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { catalog } from '../catalog.state.svelte';

/*
 * Purchase answers can arrive after the window closes. Background registration
 * keeps the pending transaction attached to its originating page and offer.
 *
 * Every one of them is dropped unless a purchase is actually in flight (the state's own
 * guard) — these headers are shared with the gift and club flows.
 */
export const catalogPurchaseHandler = (): void => {
    listen(PurchaseOKMessage, data => catalog.purchaseSucceeded(data.offer.id));

    /*
     * The server names the empty purse but not the amount it wanted, which is why the
     * alert carries a currency rather than a price.
     */
    listen(NotEnoughBalanceMessage, data => {
        if (data.notEnoughCredits) {
            catalog.purchaseFailed({
                kind: 'notEnough',
                currency: { kind: 'credits' },
            });

            return;
        }

        if (data.notEnoughActivityPoints)
            catalog.purchaseFailed({
                kind: 'notEnough',
                currency: {
                    kind: 'activityPoints',
                    activityPointType: data.activityPointType,
                },
            });
    });

    listen(PurchaseErrorMessage, data =>
        catalog.purchaseFailed({ kind: 'purchaseError', errorCode: data.errorCode }),
    );

    listen(PurchaseNotAllowedMessage, data =>
        catalog.purchaseFailed({
            kind: 'purchaseNotAllowed',
            errorType: data.errorType,
        }),
    );
};
