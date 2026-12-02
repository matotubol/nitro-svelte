import { registerAchievementSessionHandlers } from '#base/features/achievements/handlers/register.svelte';
import { requestBadgePointLimits } from '#base/features/achievements/api';
import { untrack } from 'svelte';
import { registerLandingSessionHandlers } from '#base/features/landing/handlers/register.svelte';
import { registerNotificationSessionHandlers } from '#base/features/notifications/handlers/register.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { user, wallet } from '#base/features/user/api';
import { registerUserSessionHandlers } from '#base/features/user/handlers/register.svelte';
import { registerFriendsSessionHandlers } from '#base/features/friends/handlers/register.svelte';
import { registerGroupSessionHandlers } from '#base/features/groups/handlers/register.svelte';
import { registerForumSessionHandlers } from '#base/features/forums/handlers/register.svelte';
import { registerRoomSessionHandlers } from '#base/features/room/handlers/register.svelte';
import { registerNavigatorSessionHandlers } from '#base/features/navigator/handlers/register.svelte';
import { registerCatalogSessionHandlers } from '#base/features/catalog/handlers/register.svelte';
import { registerClothingSessionHandlers } from '#base/features/clothing/handlers/register.svelte';
import { registerAvatarEditorSessionHandlers } from '#base/features/avatarEditor/handlers/register.svelte';
import { registerInventorySessionHandlers } from '#base/features/inventory/handlers/register.svelte';
import { registerWiredSessionHandlers } from '#base/features/wired/handlers/register.svelte';

/** Register all session domains before the authentication effect releases buffered packets. */
export const registerSession = (): void => {
    registerUserSessionHandlers();
    registerNotificationSessionHandlers();
    registerAchievementSessionHandlers();
    registerLandingSessionHandlers();
    registerFriendsSessionHandlers();
    registerGroupSessionHandlers();
    registerForumSessionHandlers();
    registerRoomSessionHandlers();
    registerNavigatorSessionHandlers();
    registerCatalogSessionHandlers();
    registerClothingSessionHandlers();
    registerAvatarEditorSessionHandlers();
    registerInventorySessionHandlers();
    registerWiredSessionHandlers();

    // Session handshake: re-runs per connection epoch, so a reconnected
    // session re-requests the own user and re-releases buffered traffic. The body
    // is untracked: setReady() moves the connection phase that sending reads, and a
    // tracked body would re-run the whole handshake on that write.
    $effect(() => {
        void socket.epoch;

        if (!socket.isAuthenticated) return;

        untrack(() => {
            user.refresh();
            wallet.refresh();
            requestBadgePointLimits();
            socket.setReady();
        });
    });
};
