/** Domain registration surface. Call each group once during its owning component initialization. */
import { roomLifecycleHandler } from './roomLifecycle.handler.svelte';
import { roomEntryHandler } from './roomEntry.handler.svelte';
import { roomRightsHandler } from './roomRights.handler.svelte';
import { roomModerationHandler } from './roomModeration.handler.svelte';
import { roomIgnoreHandler } from './roomIgnore.handler.svelte';
import { roomFurnitureHandler } from './roomFurniture.handler.svelte';
import { roomStackHeightsHandler } from './roomStackHeights.handler.svelte';
import { roomUsersHandler } from './roomUsers.handler.svelte';
import { roomMovementHandler } from './roomMovement.handler.svelte';
import { chatHandler } from './chat.handler.svelte';
import { infostandHandler } from './infostand.handler.svelte';
import { tradingHandler } from './trading.handler.svelte';

export const registerRoomSessionHandlers = (): void => {
    roomLifecycleHandler();
    roomEntryHandler();
    roomRightsHandler();
    roomModerationHandler();
    roomIgnoreHandler();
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
