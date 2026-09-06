import {
    HabboUserBadgesMessage,
    RelationshipStatusInfoEventMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/core/net/listen.svelte';
import { infostand } from './infostand.state.svelte';
export const infostandHandler = (): void => {
    listen(HabboUserBadgesMessage, data =>
        infostand.setBadges(
            data.userId,
            Array.from(data.badges, ([slot, code]) => ({ slot, code })),
        ),
    );
    listen(RelationshipStatusInfoEventMessage, data =>
        infostand.setRelationships(data.userId, data.entries),
    );
};
