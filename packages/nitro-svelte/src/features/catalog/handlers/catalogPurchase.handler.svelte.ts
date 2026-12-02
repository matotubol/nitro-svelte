import {
    CatalogPurchaseResultMessage,
    GiftWrappingConfigurationEventMessage,
    ClubGiftInfoEventMessage,
    ClubGiftSelectedEventMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { catalog } from '../catalog.state.svelte';
import { clubGifts } from '../clubGifts.state.svelte';

export const catalogPurchaseHandler = (): void => {
    listen(GiftWrappingConfigurationEventMessage, data => catalog.applyWrapping(data));
    listen(ClubGiftInfoEventMessage, data => clubGifts.apply(data));
    listen(ClubGiftSelectedEventMessage, data => clubGifts.settle(data));
    listen(UserObjectMessage, data => catalog.resumePurchase(data.userInfo.userId));
    listen(CatalogPurchaseResultMessage, data => catalog.settlePurchase(data));
};
