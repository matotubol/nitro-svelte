import type { AutoDetectOptions, Renderer } from 'pixi.js';
import { autoDetectRenderer, TextureSource } from 'pixi.js';

// skipEvents: false keeps pixi's event system alive (stage core); legacy callers omit it
// and keep the historical destroy
export type PrepareRendererOptions = Partial<AutoDetectOptions> & { skipEvents?: boolean };

let renderer: Renderer;

export const PrepareRenderer = async (options: PrepareRendererOptions): Promise<Renderer> => {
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

export const GetRenderer = () => renderer;
