export interface SurfaceSkin {
    readonly image: string;
    readonly slice: string;
    readonly width: string;
    readonly overlay?: string;
}

const border = (variant: number, inset: number): SurfaceSkin => ({
    image: `var(--border-${variant}-default-src)`,
    slice: `${inset} fill`,
    width: `${inset}px`,
});

/** Original skin IDs and slice dimensions from the Flash/React border tables. */
export const BORDER_SKINS = {
    0: border(0, 6),
    1: border(1, 6),
    2: border(2, 6),
    3: border(3, 3),
    4: border(4, 6),
    5: border(5, 5),
    6: border(6, 8),
    7: { ...border(7, 8), slice: '8 8 9 8 fill', width: '8px 8px 9px 8px' },
    9: { ...border(9, 7), slice: '7 7 8 7 fill', width: '7px 7px 8px 7px' },
    10: { ...border(10, 6), slice: '6 6 8 6 fill', width: '6px 6px 8px 6px' },
    105: { ...border(105, 5), overlay: 'var(--border-105-default-shine-src)' },
} as const;

export type BorderVariant = keyof typeof BORDER_SKINS;

/** Atlas crop: retain the original corners while stretching only straight edges. */
export const BUBBLE_SKINS = {
    0: {
        image: 'var(--bubble-0-default-src)',
        slice: '5 5 6 5 fill',
        width: '5px 5px 6px 5px',
    },
    7: {
        image: 'var(--bubble-7-sliced-src)',
        slice: '7 7 8 7 fill',
        width: '7px 7px 8px 7px',
    },
} as const satisfies Record<number, SurfaceSkin>;

export type BubbleVariant = keyof typeof BUBBLE_SKINS;

export const FRAME_SKINS = {
    3: {
        image: 'var(--frame-3-default-src)',
        overlay: 'var(--frame-3-default-shine-src)',
        slice: '33 10 10 10 fill',
        width: '33px 10px 10px 10px',
    },
} as const satisfies Record<number, SurfaceSkin>;

/** Multiply sRGB channels just as the reference sprite tint does; preserve alpha. */
export function skinTintMatrix(color: string): string {
    if (!/^#[\da-f]{6}$/i.test(color)) throw new Error('Skin tint must be #rrggbb');
    const red = parseInt(color.slice(1, 3), 16) / 255;
    const green = parseInt(color.slice(3, 5), 16) / 255;
    const blue = parseInt(color.slice(5, 7), 16) / 255;
    return `${red} 0 0 0 0 0 ${green} 0 0 0 0 0 ${blue} 0 0 0 0 0 1 0`;
}
