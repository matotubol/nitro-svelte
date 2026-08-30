import { NitroLogger } from '@nitrodevco/nitro-api';
import { GetNitroStage, GetRenderer } from '@nitrodevco/nitro-renderer';

/*
 * Dev-only wiring for the @pixi/devtools browser extension. The dynamic import
 * keeps it out of the production bundle entirely (the DEV guard makes the whole
 * body dead code in a build), and the install re-runs on 'device-restored'
 * because GpuService.restart swaps the renderer instance out from under any
 * earlier registration — never cache a singleton getter's return across a frame.
 *
 * Leak rule 1, named-bus case: the stage event emitter lives for the page and so
 * does this diagnostic, so the 'device-restored' subscription is deliberately
 * never released. install() is idempotent per page (module flag), HMR-safe.
 */
let installed = false;

export const installPixiDevtools = (): void => {
    if (!import.meta.env.DEV || installed) return;

    installed = true;

    const init = (): void => {
        const renderer = GetRenderer();

        if (!renderer) return;

        import('@pixi/devtools')
            .then(({ initDevtools }) => initDevtools({ renderer }))
            .catch((error: unknown) =>
                NitroLogger.warn('pixi devtools failed to load', error),
            );
    };

    init();
    GetNitroStage().events.on('device-restored', init);
};
