/** Domain registration surface. Call each group once during its owning component initialization. */
import { clothingHandler } from './clothing.handler.svelte';
import { clothingRoomHandler } from './clothingRoom.handler.svelte';

export const registerClothingSessionHandlers = (): void => {
    clothingHandler();
    clothingRoomHandler();
};
