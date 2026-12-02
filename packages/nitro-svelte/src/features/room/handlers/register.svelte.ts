/** Domain registration surface. Call each group once during its owning component initialization. */
import { roomLifecycleHandler } from './roomLifecycle.handler.svelte';
import { roomEntryHandler } from './roomEntry.handler.svelte';
import { roomRightsHandler } from './roomRights.handler.svelte';
import { roomModerationHandler } from './roomModeration.handler.svelte';
import { roomRestrictionsHandler } from './roomRestrictions.handler.svelte';
import { roomFurnitureHandler } from './roomFurniture.handler.svelte';
import { roomStackHeightsHandler } from './roomStackHeights.handler.svelte';
import { roomUsersHandler } from './roomUsers.handler.svelte';
import { roomMovementHandler } from './roomMovement.handler.svelte';
import { chatHandler } from './chat.handler.svelte';
import { infostandHandler } from './infostand.handler.svelte';
import { tradingHandler } from './trading.handler.svelte';

import { ROOM_POLICY_MODULES } from '../policy/roomPolicyModules';
import { room } from '../room.state.svelte';

export const registerRoomSessionHandlers = (): void => {
    // before roomLifecycleHandler: it is what calls room.open()
    room.setPolicyModules(ROOM_POLICY_MODULES);

    roomLifecycleHandler();
    roomEntryHandler();
    roomRightsHandler();
    roomModerationHandler();
    roomRestrictionsHandler();
    roomFurnitureHandler();
    roomStackHeightsHandler();
    roomUsersHandler();
    roomMovementHandler();
    tradingHandler();
};

export const registerRoomChatHandlers = (): void => {
    chatHandler();
};

export const registerRoomInfostandHandlers = (): void => {
    infostandHandler();
};
