import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import {
    ACTIVITY_POINT_TYPE_DIAMONDS,
    ACTIVITY_POINT_TYPE_DUCKETS,
} from '#base/features/user/api';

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

/*
 * `PurchaseNotAllowed` uses 1 for "you need Habbo Club". CatalogPurchaseErrorType's name
 * for 1 belongs to the OTHER purchase-error packet, so this is spelled out here rather
 * than borrowed from an enum that means something else on this wire.
 */
const NOT_ALLOWED_REQUIRES_CLUB = 1;

const activityPointName = (type: number): string => {
    if (type === ACTIVITY_POINT_TYPE_DUCKETS) return i18n.t('purse.duckets', 'Duckets');

    if (type === ACTIVITY_POINT_TYPE_DIAMONDS)
        return i18n.t('purse.diamonds', 'Diamonds');

    return i18n.t(`activitypoint.name.${type}`, `Currency ${type}`);
};

const currencyName = (currency: CatalogCurrency): string => {
    if (currency.kind === 'credits') return i18n.t('purse.credits', 'Credits');

    if (currency.kind === 'silver') return i18n.t('purse.silver', 'Silver');

    return activityPointName(currency.activityPointType);
};

const clubRequiredMessage = (): string =>
    i18n.t(
        'catalog.alert.purchasenotallowed.hc.description',
        'You need Habbo Club to buy this item.',
    );

export const catalogAlertTitle = (alert: CatalogAlert): string => {
    switch (alert.kind) {
        case 'clubRequired':
        case 'purchaseNotAllowed':
            return i18n.t(
                'catalog.alert.purchasenotallowed.title',
                'Purchase not allowed',
            );
        case 'notEnough': {
            if (alert.currency.kind === 'credits')
                return i18n.t('catalog.alert.notenough.title', 'Not enough credits');

            const name = currencyName(alert.currency);

            return i18n.t(
                'catalog.alert.notenough.activitypoints.title',
                `Not enough ${name}`,
                { currencyname: name },
            );
        }
        case 'purchaseError':
            return i18n.t('catalog.alert.purchaseerror.title', 'Purchase failed');
    }
};

export const catalogAlertMessage = (alert: CatalogAlert): string => {
    switch (alert.kind) {
        case 'clubRequired':
            return clubRequiredMessage();
        case 'purchaseNotAllowed':
            return alert.errorType === NOT_ALLOWED_REQUIRES_CLUB
                ? clubRequiredMessage()
                : i18n.t(
                      'catalog.alert.purchasenotallowed.unknown.description',
                      'This offer cannot be purchased.',
                  );
        case 'notEnough': {
            if (alert.currency.kind === 'credits')
                return i18n.t(
                    'catalog.alert.notenough.credits.description',
                    'You do not have enough credits for this purchase.',
                );

            const name = currencyName(alert.currency);

            return i18n.t(
                'catalog.alert.notenough.activitypoints.description',
                `You do not have enough ${name} for this purchase.`,
                { currencyname: name },
            );
        }
        case 'purchaseError': {
            const fallback = i18n.t(
                'catalog.alert.purchaseerror.description',
                'The purchase could not be completed.',
            );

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
