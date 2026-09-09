import { landingSessionHandler } from '../handlers/landingSession.handler.svelte';
export const mountLanding = (): (() => void) =>
    $effect.root(() => landingSessionHandler());
