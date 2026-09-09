import { expect, it } from 'vitest';
import {
    badgeGlowColor,
    badgeGlowTintMatrix,
    badgeGlowParameters,
    badgeGlowBlurKernel,
    badgeRaritySkin,
    BADGE_GLOW_DURATION_MS,
    BADGE_GLOW_KEY_TIMES,
    BADGE_GLOW_STRENGTHS,
} from '#base/theme/skins/badgeRarity';

it('matches AS3 rarity labels, darkened tags and separate uncommon glow color', () => {
    expect(badgeRaritySkin(1, false)).toEqual({ name: 'common', color: '#777777' });
    expect(badgeRaritySkin(1, true)).toEqual({ name: 'uncommon', color: '#ffb74d' });
    expect(badgeRaritySkin(2, true)).toEqual({ name: 'rare', color: '#56a152' });
    expect(badgeGlowColor(0, true)).toBeUndefined();
    expect(badgeGlowColor(1, false)).toBeUndefined();
    expect(badgeGlowColor(1, true)).toBe(11759111);
    expect(badgeGlowColor(4, true)).toBe(12809942);
    expect(badgeGlowColor(99, true)).toBeUndefined();
});

it('returns to neutral and uses the source pulse and normalized color matrix offsets', () => {
    expect(BADGE_GLOW_DURATION_MS).toBe(496);
    expect(BADGE_GLOW_STRENGTHS).toHaveLength(32);
    expect(
        BADGE_GLOW_KEY_TIMES.split(';')
            .map(Number)
            .map(time => Math.round(time * BADGE_GLOW_DURATION_MS)),
    ).toEqual(Array.from({ length: 32 }, (_, tick) => tick * 16));
    expect(BADGE_GLOW_STRENGTHS[0]).toBe(0);
    expect(BADGE_GLOW_STRENGTHS.at(-1)).toBe(0);
    expect(BADGE_GLOW_STRENGTHS[1]).toBeCloseTo(1 - ((1 / 31) * 1.75 - 0.7) ** 2);
    expect(badgeGlowTintMatrix(0xff0000, 0)).toBe(
        '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0',
    );
    const tinted = badgeGlowTintMatrix(0xff0000, 1).split(' ').map(Number);
    expect(tinted[4]).toBeCloseTo(80 / 255);
    expect(tinted[6]).toBe(0.52);
    expect(tinted[18]).toBe(1);
});

it('keeps native byte and fixed-point precision, including the nearly finished inner pulse', () => {
    expect(badgeGlowParameters(0.5, false)).toEqual({
        alpha: 89 / 255,
        strength: 409 / 256,
        width: 6,
    });
    expect(badgeGlowParameters(0.5, true)).toEqual({
        alpha: 28 / 255,
        strength: 281 / 256,
        width: 3,
    });
    expect(badgeGlowParameters(BADGE_GLOW_STRENGTHS[30], true).alpha).toBe(0);
});

it('uses centered box taps with fractional edges, rather than a Gaussian halo', () => {
    expect(badgeGlowBlurKernel(3, 5)).toBe('0 1 1 1 0');
    expect(badgeGlowBlurKernel(4, 5).split(' ').map(Number)).toEqual([
        127 / 255,
        1,
        1,
        1,
        127 / 255,
    ]);
    expect(badgeGlowBlurKernel(8, 9).split(' ').map(Number)).toEqual([
        127 / 255,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        127 / 255,
    ]);
});
