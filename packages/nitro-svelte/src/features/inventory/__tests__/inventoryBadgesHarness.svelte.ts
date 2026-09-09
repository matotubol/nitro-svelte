import { inventoryBadgesHandler } from '../handlers/inventoryBadges.handler.svelte';
import { inventoryBadges } from '../inventoryBadges.state.svelte';
import { infostandHandler } from '#base/features/room/handlers/infostand.handler.svelte';

export const mountBadgeInfostand = (): (() => void) =>
    $effect.root(() => infostandHandler());

export const mountBadgeInventory = (): (() => void) =>
    $effect.root(() => {
        inventoryBadgesHandler();
        $effect(() => {
            if (!inventoryBadges.isLoaded) inventoryBadges.requestBadges();
        });
    });
