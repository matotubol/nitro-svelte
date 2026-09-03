import {
    ActivityPointsMessage,
    CreditBalanceEventMessage,
    HabboActivityPointNotificationMessage,
    SilverBalanceMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/core/net/listen.svelte';
import { wallet } from '#base/core/user/wallet.state.svelte';

/*
 * Packet → state bridge for the player's balances. Registered by MainView, not by a
 * feature: the server pushes a new credit count the moment anything is spent or earned,
 * whichever window happens to be open.
 */
export const walletHandler = (): void => {
    listen(CreditBalanceEventMessage, data => wallet.setCredits(data.balance));

    listen(SilverBalanceMessage, data => wallet.setSilver(data.silverBalance));

    listen(ActivityPointsMessage, data =>
        wallet.setAllActivityPoints(data.pointsByCategoryId),
    );

    listen(HabboActivityPointNotificationMessage, data =>
        wallet.setActivityPoints(data.type, data.amount),
    );
};
