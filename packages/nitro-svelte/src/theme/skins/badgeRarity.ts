import { BadgeRarity } from '@nitrodevco/nitro-api';

const RARITY_NAMES = [
    'common',
    'uncommon',
    'rare',
    'epic',
    'mythical',
    'legendary',
    'unique',
] as const;
const DISPLAY_COLORS = [
    0x777777, 0xffb74d, 0x85f97f, 0x66baff, 0xc376d6, 0xd62f24, 0xcc9200,
] as const;
const DARKEN = [0, 0, 0.35, 0.2, 0.15, 0.1, 0] as const;

export const badgeGlowColor = (
    rarity: number,
    uncommon: boolean,
): number | undefined => {
    if (rarity === BadgeRarity.Uncommon && uncommon) return 0xb36e07;
    if (
        !Number.isInteger(rarity) ||
        rarity < BadgeRarity.Rare ||
        rarity > BadgeRarity.Unique
    )
        return undefined;
    return DISPLAY_COLORS[rarity];
};

// BadgeImageWidget uses Timer(16, int(500 / 16)), then restores the original filters.
export const BADGE_GLOW_DURATION_MS = 496;
export const BADGE_GLOW_STRENGTHS = Array.from({ length: 32 }, (_, tick) =>
    tick === 0 || tick === 31
        ? 0
        : Math.max(0, Math.min(1, 1 - ((tick / 31) * 1.75 - 0.7) ** 2)),
);
export const BADGE_GLOW_KEY_TIMES = BADGE_GLOW_STRENGTHS.map(
    (_, tick) => tick / 31,
).join(';');

/** Native GlowFilter parameters use byte alpha, FIXED8 strength and FIXED16 blur. */
export const badgeGlowParameters = (strength: number, inner: boolean) => ({
    alpha: Math.floor((inner ? 0.22 : 0.7) * strength * 255) / 255,
    strength:
        Math.floor((inner ? 0.8 + strength * 0.6 : 1 + strength * 1.2) * 256) / 256,
    width: Math.floor((inner ? 2 + strength * 2 : 4 + strength * 4) * 65536) / 65536,
});

/** Centered fractional box blur (SWF spec, BlurFilter), padded to a fixed SVG order. */
export const badgeGlowBlurKernel = (width: number, order: number): string => {
    const radius = (width - 1) / 2;
    const fullRadius = Math.ceil(radius) - 1;
    const edgeWeight = Math.floor((radius - fullRadius) * 255) / 255;
    return Array.from({ length: order }, (_, index) => {
        const offset = Math.abs(index - (order - 1) / 2);
        return offset <= fullRadius ? 1 : offset === fullRadius + 1 ? edgeWeight : 0;
    }).join(' ');
};

export const badgeGlowTintMatrix = (color: number, strength: number): string => {
    const [r, g, b] = [(color >> 16) & 255, (color >> 8) & 255, color & 255].map(
        channel => channel / 255,
    );
    const mix = 0.48 * strength;
    const cross = mix * 0.05;
    const offset = (80 / 255) * strength;
    return [
        1 - mix + mix * r,
        cross * g,
        cross * b,
        0,
        r * offset,
        cross * r,
        1 - mix + mix * g,
        cross * b,
        0,
        g * offset,
        cross * r,
        cross * g,
        1 - mix + mix * b,
        0,
        b * offset,
        0,
        0,
        0,
        1,
        0,
    ].join(' ');
};

/** AS3 BadgeRarity.getWhiteBackgroundTagColor; keep pixel-art label colors in theme. */
export const badgeRaritySkin = (rarity: number, uncommon: boolean) => {
    const tier =
        Number.isInteger(rarity) &&
        rarity >= 0 &&
        rarity < RARITY_NAMES.length &&
        (rarity !== BadgeRarity.Uncommon || uncommon)
            ? rarity
            : BadgeRarity.Common;
    const color = DISPLAY_COLORS[tier];
    const scale = 1 - DARKEN[tier];
    const darkened =
        (Math.floor(((color >> 16) & 255) * scale) << 16) |
        (Math.floor(((color >> 8) & 255) * scale) << 8) |
        Math.floor((color & 255) * scale);
    return {
        name: RARITY_NAMES[tier],
        color: '#' + darkened.toString(16).padStart(6, '0'),
    };
};
