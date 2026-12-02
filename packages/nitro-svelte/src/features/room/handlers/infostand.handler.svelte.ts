import { HabboGroupBadgesMessage, PetInfoMessage } from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { infostand } from '../infostand/infostand.state.svelte';
export const infostandHandler = (): void => {
    listen(PetInfoMessage, data => infostand.receivePetInfo(data));
    listen(HabboGroupBadgesMessage, data => infostand.receiveGroupBadges(data));
};
