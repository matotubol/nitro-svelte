import { afterEach, expect, it, vi } from 'vitest';

import {
    displayDensity,
    onDisplayDensityChange,
    uiImageRendering,
} from '../displayDensity';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

it.each([
    [1, 'pixelated', 'pixelated'],
    [1.25, 'auto', 'auto'],
    [1.5, 'auto', 'pixelated'],
    [1.75, 'auto', 'auto'],
    [2, 'pixelated', 'pixelated'],
] as const)('samples native and doubled sprites at %sx', (density, native, doubled) => {
    vi.stubGlobal('window', { devicePixelRatio: density });
    expect(uiImageRendering()).toBe(native);
    expect(uiImageRendering(2)).toBe(doubled);
});

it('observes a scale change even when the viewport stays the same', () => {
    vi.useFakeTimers();
    const queries: EventTarget[] = [];
    const display = {
        devicePixelRatio: 1.5,
        matchMedia: () => {
            const query = new EventTarget();
            queries.push(query);
            return query;
        },
    };
    vi.stubGlobal('window', display);

    const changed = vi.fn();
    const stop = onDisplayDensityChange(changed);
    try {
        expect(displayDensity()).toBe(1.5);
        expect(vi.getTimerCount()).toBe(1);
        display.devicePixelRatio = 2;
        queries[0].dispatchEvent(new Event('change'));
        expect(changed).toHaveBeenCalledTimes(1);
        expect(displayDensity()).toBe(2);

        display.devicePixelRatio = 1.25;
        vi.advanceTimersByTime(1000);
        expect(displayDensity()).toBe(1.25);
        vi.advanceTimersByTime(2000);
        expect(changed).toHaveBeenCalledTimes(2);
        expect(queries).toHaveLength(3);
    } finally {
        stop();
    }
    expect(vi.getTimerCount()).toBe(0);
    display.devicePixelRatio = 1;
    queries[2].dispatchEvent(new Event('change'));
    expect(queries).toHaveLength(3);
});
