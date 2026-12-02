import { WalletCurrencyType } from '@nitrodevco/nitro-api';

import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import {
    ACTIVITY_POINT_TYPE_DIAMONDS,
    ACTIVITY_POINT_TYPE_DUCKETS,
} from './wallet.state.svelte';

export function walletCurrencyName(
    type: WalletCurrencyType,
    activityPointType = -1,
): string {
    switch (type) {
        case WalletCurrencyType.Credits:
            return i18n.t('purse.credits', i18n.t('credits', 'Credits'));
        case WalletCurrencyType.Silver:
            return i18n.t('purse.silver', i18n.t('silver.currency.name', 'Silver'));
        case WalletCurrencyType.Emeralds:
            return i18n.t('purse.emeralds', 'Emeralds');
        case WalletCurrencyType.ActivityPoints:
            if (activityPointType === ACTIVITY_POINT_TYPE_DUCKETS)
                return i18n.t('purse.duckets', i18n.t('tooltip.duckets', 'Duckets'));
            if (activityPointType === ACTIVITY_POINT_TYPE_DIAMONDS)
                return i18n.t('purse.diamonds', i18n.t('tooltip.diamonds', 'Diamonds'));
            return i18n.t(
                `activitypoint.name.${activityPointType}`,
                `Currency ${activityPointType}`,
            );
    }
}
