import { WalletCurrencyType } from '@nitrodevco/nitro-api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { walletCurrencyName } from '#base/features/user/api';

import type { CatalogCurrency } from './catalogPrice';

/*
 * Why a purchase did not happen. The state stores the fact; this file turns it into
 * copy. A state class that composed sentences would have to hold a translator, and the
 * same refusal would read differently in the next surface that raised it.
 */
export type CatalogAlert =
    | { kind: 'clubRequired' }
    | { kind: 'notEnough'; currency: CatalogCurrency }
    | { kind: 'purchaseError'; errorCode: number }
    | { kind: 'purchaseNotAllowed'; errorType: number };

export const isCreditShortfall = (alert: CatalogAlert | undefined): boolean =>
    alert?.kind === 'notEnough' && alert.currency.kind === 'credits';

/*
 * `PurchaseNotAllowed` uses 1 for "you need Habbo Club". CatalogPurchaseErrorType's name
 * for 1 belongs to the OTHER purchase-error packet, so this is spelled out here rather
 * than borrowed from an enum that means something else on this wire.
 */
const NOT_ALLOWED_REQUIRES_CLUB = 1;

const currencyName = (currency: CatalogCurrency): string => {
    if (currency.kind === 'credits')
        return walletCurrencyName(WalletCurrencyType.Credits);
    if (currency.kind === 'silver')
        return walletCurrencyName(WalletCurrencyType.Silver);
    return walletCurrencyName(
        WalletCurrencyType.ActivityPoints,
        currency.activityPointType,
    );
};

const clubRequiredMessage = (): string =>
    i18n.t('catalog.alert.purchasenotallowed.hc.description');

export const catalogAlertTitle = (alert: CatalogAlert): string => {
    switch (alert.kind) {
        case 'clubRequired':
        case 'purchaseNotAllowed':
            return i18n.t('catalog.alert.purchasenotallowed.title');
        case 'notEnough': {
            if (alert.currency.kind === 'credits')
                return i18n.t('catalog.alert.notenough.title');

            const name = currencyName(alert.currency);

            return i18n.t('catalog.alert.notenough.activitypoints.title', undefined, {
                currencyname: name,
            });
        }
        case 'purchaseError':
            return i18n.t('catalog.alert.purchaseerror.title');
    }
};

export const catalogAlertMessage = (alert: CatalogAlert): string => {
    switch (alert.kind) {
        case 'clubRequired':
            return clubRequiredMessage();
        case 'purchaseNotAllowed':
            return alert.errorType === NOT_ALLOWED_REQUIRES_CLUB
                ? clubRequiredMessage()
                : i18n.t('catalog.alert.purchasenotallowed.unknown.description');
        case 'notEnough': {
            if (alert.currency.kind === 'credits')
                return i18n.t('catalog.alert.notenough.credits.description');

            const name = currencyName(alert.currency);

            return i18n.t(
                'catalog.alert.notenough.activitypoints.description',
                undefined,
                { currencyname: name },
            );
        }
        case 'purchaseError': {
            const fallback = i18n.t('catalog.alert.purchaseerror.description');

            // the server's code indexes a per-reason text; 0 means it named no reason
            return alert.errorCode > 0
                ? i18n.t(
                      `catalog.alert.purchaseerror.description.${alert.errorCode}`,
                      fallback,
                  )
                : fallback;
        }
    }
};
