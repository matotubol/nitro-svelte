import {
    HabboUserBadgesMessage,
    PetInfoMessage,
    RelationshipStatusInfoEventMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { infostand } from '../infostand/infostand.state.svelte';
export const infostandHandler = (): void => {
    listen(HabboUserBadgesMessage, data =>
        infostand.setBadges(data.userId, data.badges),
    );
    listen(RelationshipStatusInfoEventMessage, data =>
        infostand.setRelationships(data.userId, data.entries),
    );
    listen(PetInfoMessage, data => infostand.receivePetInfo(data));
};
