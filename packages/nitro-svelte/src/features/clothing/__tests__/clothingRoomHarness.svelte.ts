import { registerClothingSessionHandlers } from '../handlers/register.svelte';

export const mountClothingHandlers = (): (() => void) =>
    $effect.root(registerClothingSessionHandlers);
