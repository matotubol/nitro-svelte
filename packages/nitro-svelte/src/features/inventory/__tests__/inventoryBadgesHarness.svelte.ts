import { inventoryBadgesHandler } from '../handlers/inventoryBadges.handler.svelte';
import { inventoryBadges } from '../inventoryBadges.state.svelte';
import { profileHandler } from '#base/features/user/handlers/profile.handler.svelte';

export const mountBadgeInfostand = (): (() => void) =>
    $effect.root(() => profileHandler());

export const mountBadgeInventory = (): (() => void) =>
    $effect.root(() => {
        inventoryBadgesHandler();
        $effect(() => {
            if (!inventoryBadges.isLoaded) inventoryBadges.requestBadges();
        });
    });
