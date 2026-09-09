import { roomLifecycleHandler } from '../roomLifecycle.handler.svelte';
import { roomRightsHandler } from '../roomRights.handler.svelte';
import { roomStackHeightsHandler } from '../roomStackHeights.handler.svelte';

export const mountRoomLifecycle = (): (() => void) =>
    $effect.root(() => {
        roomLifecycleHandler();
        roomRightsHandler();
        roomStackHeightsHandler();
    });
