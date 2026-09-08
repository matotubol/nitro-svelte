import { registerCatalogSessionHandlers } from '../handlers/register.svelte';
import { catalog } from '../catalog.state.svelte';

export const observeCatalogContent = (
    onChange: (pageId: number | undefined) => void,
): (() => void) =>
    $effect.root(() => {
        $effect(() => onChange(catalog.contentNode?.pageId));
    });

export const mountCatalogHandlers = (): (() => void) =>
    $effect.root(() => {
        registerCatalogSessionHandlers();
    });
