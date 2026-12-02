import { mount } from 'svelte';
import { on } from 'svelte/events';
import { bindUiImageRendering } from '../../src/app/bindUiImageRendering.svelte';

let release: (() => void) | undefined;

function dispose() {
    release?.();
    release = undefined;
}

/** A review page may mount several views into the same document. */
export const mountReview: typeof mount = (component, options) => {
    if (!release) {
        release = $effect.root(() => {
            bindUiImageRendering();
            return on(window, 'pagehide', event => {
                if (!event.persisted) dispose();
            });
        });
        import.meta.hot?.dispose(dispose);
    }
    return mount(component, options);
};
