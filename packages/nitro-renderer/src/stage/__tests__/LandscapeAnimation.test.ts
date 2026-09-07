import { describe, expect, it } from 'vitest';

import {
    landscapeAnimationTime,
    landscapeItemPosition,
} from '../scene/LandscapeAnimation';

describe('landscape animation', () => {
    it('moves in world units per second at both zoom levels', () => {
        // A 0.2-unit/second cloud travels one world unit in five seconds.
        expect(landscapeItemPosition(0.25, 0.2, 10, 320, 5000)).toBe(112);
        expect(landscapeItemPosition(0.25, 0.2, 10, 160, 5000)).toBe(56);
    });

    it('wraps forward and backward, including multiple panorama crossings', () => {
        expect(landscapeItemPosition(0.9, 2, 10, 1000, 1000)).toBe(100);
        expect(landscapeItemPosition(0.1, -2, 10, 1000, 1000)).toBe(900);
        expect(landscapeItemPosition(0.25, -20, 10, 320, 5000)).toBe(80);
    });

    it('holds the same sample until the half-second raster boundary', () => {
        expect(landscapeAnimationTime(499)).toBe(0);
        expect(landscapeAnimationTime(500)).toBe(500);
        expect(landscapeAnimationTime(999)).toBe(500);
    });

    it('keeps stationary layers fixed and handles a zero panorama extent', () => {
        expect(landscapeItemPosition(0.25, 0, 10, 320, 60000)).toBe(80);
        expect(landscapeItemPosition(0.25, 2, 0, 320, 60000)).toBe(80);
    });
});
