/** Headless domain surface. No view or handler registration side effects. */
import { playerBlocks } from './playerBlocks.state.svelte';
export const isPlayerBlocked = (id: number) => playerBlocks.has(id);
export { user } from './user.state.svelte';
export {
    openProfile,
    inspectRoomPlayer,
    refreshViewedProfile,
} from './profile/profile.state.svelte';
export { getPlayerDetails } from './profile/playerDetails.state.svelte';
export { walletCurrencyName } from './walletCurrencyName';
export {
    wallet,
    ACTIVITY_POINT_TYPE_DIAMONDS,
    ACTIVITY_POINT_TYPE_DUCKETS,
} from './wallet.state.svelte';
