import { on } from 'svelte/events';
import { createSubscriber } from 'svelte/reactivity';
import { TimerBag } from './TimerBag';

export function onDisplayDensityChange(update: () => void): () => void {
    const timers = new TimerBag();
    let density = window.devicePixelRatio;
    const listen = () =>
        on(window.matchMedia(`(resolution: ${density}dppx)`), 'change', refresh);
    let stopListening = listen();
    function refresh() {
        const next = window.devicePixelRatio;
        if (density === next) return;

        density = next;
        stopListening();
        stopListening = listen();
        update();
    }

    // A monitor move can keep the CSS viewport size and skip the media query event.
    // One check serves all mounted labels and sprites. Only a new density repaints.
    timers.interval(refresh, 1000);
    return () => {
        stopListening();
        timers.disposeAll();
    };
}

const subscribe = createSubscriber(onDisplayDensityChange);

/** Reactive physical pixels per CSS pixel for browser UI artwork. */
export function displayDensity(): number {
    if (typeof window === 'undefined') return 1;
    subscribe();
    return window.devicePixelRatio || 1;
}

/** Sample native pixel art sharply whenever a source pixel covers whole device pixels. */
export function uiImageRendering(magnification = 1): 'pixelated' | 'auto' {
    return Number.isInteger(displayDensity() * magnification) ? 'pixelated' : 'auto';
}
