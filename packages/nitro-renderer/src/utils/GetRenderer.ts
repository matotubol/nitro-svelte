import type { AutoDetectOptions, Renderer } from 'pixi.js';
import { autoDetectRenderer, TextureSource } from 'pixi.js';

// skipEvents: false keeps pixi's event system alive (stage core); legacy callers omit it
// and keep the historical destroy
export type PrepareRendererOptions = Partial<AutoDetectOptions> & {
    skipEvents?: boolean;
};

let renderer: Renderer | undefined;

export const PrepareRenderer = async (
    options: PrepareRendererOptions,
): Promise<Renderer> => {
    TextureSource.defaultOptions.scaleMode = 'nearest';

    const { skipEvents, ...rendererOptions } = options;

    // explicit GPU texture GC policy (current pixi defaults, stated so upgrades can't
    // drift it): unload after 60s unused, sweep every 30s; atlases opt out per-source
    renderer = await autoDetectRenderer({
        gcActive: true,
        gcMaxUnusedTime: 60000,
        gcFrequency: 30000,
        ...rendererOptions,
    });

    if (skipEvents !== false) renderer.events?.destroy();

    return renderer;
};

export const GetRenderer = (): Renderer | undefined => renderer;

// The throwing accessor for paths that cannot proceed without a live device (raster
// hosts, TextureUtils submits). A failed restart leaves GetRenderer() undefined —
// never the destroyed corpse — so these callers fail loud instead of submitting
// work to a dead device.
export const RequireRenderer = (): Renderer => {
    if (!renderer) throw new Error('renderer unavailable');

    return renderer;
};

// Nulls the slot iff it still holds `r`: destroying a replaced renderer must never
// clobber a successor a concurrent PrepareRenderer already installed.
export const ReleaseRenderer = (r: Renderer): void => {
    if (renderer === r) renderer = undefined;
};
