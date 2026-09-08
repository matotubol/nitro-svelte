import { registerSession } from '../registerSession.svelte';
import { registerNavigatorWindowHandlers } from '#base/features/navigator/handlers/register.svelte';

export const mountSession = (): (() => void) => $effect.root(registerSession);
export const mountNavigatorWindow = (): (() => void) =>
    $effect.root(registerNavigatorWindowHandlers);
