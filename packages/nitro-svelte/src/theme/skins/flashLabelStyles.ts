import type { FlashLabelFormat } from '#base/lib/flashText/flashTextRenderer';

interface FlashLabelStyle extends FlashLabelFormat {
    face: string;
}

// The corresponding Habbo styles in Nitro React's habboTextStyles.ts.
const ubuntu = { antiAliasType: 'advanced', sharpness: 80, thickness: -15 } as const;
const ubuntuRegular = { ...ubuntu, face: 'ubuntu-regular', fontSize: 12 } as const;
const ubuntuBold = { ...ubuntu, face: 'ubuntu-bold', fontSize: 12 } as const;
const illuminaRegular = {
    ...ubuntuRegular,
    fontSize: 11,
    etchingColor: 0xb2ffffff,
    etchingPosition: 'bottom',
} as const;
const darkHeading = { ...ubuntuBold, color: 0xffffff } as const;
const volter = { antiAliasType: 'normal', fontSize: 9 } as const;
const volterAdvanced = {
    ...volter,
    antiAliasType: 'advanced',
    kerning: false,
} as const;

export const flashLabelStyles = {
    // The quest templates set the face directly, with zero sharpness/thickness and no kerning.
    quest_regular: {
        face: 'ubuntu-regular',
        fontSize: 12,
        antiAliasType: 'advanced',
        sharpness: 0,
        thickness: 0,
        kerning: false,
    },
    quest_bold: {
        face: 'ubuntu-bold',
        fontSize: 12,
        antiAliasType: 'advanced',
        sharpness: 0,
        thickness: 0,
        kerning: false,
    },
    u_small: { ...ubuntu, face: 'ubuntu-regular', fontSize: 10 },
    u_headline_big: { ...ubuntuBold, fontSize: 18 },
    u_regular: ubuntuRegular,
    u_tool_tip: {
        face: 'ubuntu-regular',
        fontSize: 11,
        color: 0xffffff,
        kerning: true,
        antiAliasType: 'advanced',
    },
    button_shiny_regular: ubuntuRegular,
    button_shiny_bold: ubuntuBold,
    il_regular_white: { ...ubuntuRegular, fontSize: 11, color: 0xffffff },
    il_regular: illuminaRegular,
    il_small: { ...illuminaRegular, fontSize: 9 },
    il_link_regular: { ...illuminaRegular, underline: true },
    il_link_strong: { ...illuminaRegular, face: 'ubuntu-bold', underline: true },
    ubuntu_condensed_title: {
        ...ubuntu,
        face: 'ubuntu-condensed',
        fontSize: 18,
        color: 0xffffff,
        thickness: 200,
    },
    u_bold: ubuntuBold,
    u_frame_title: ubuntuBold,
    button_tab: { ...volter, face: 'volter' },
    id_link_regular: {
        ...ubuntuRegular,
        fontSize: 11,
        color: 0xffffff,
        underline: true,
    },
    u_headline_small: { face: 'ubuntu-bold', antiAliasType: 'advanced', fontSize: 14 },
    u_headline_medium: { face: 'ubuntu-bold', antiAliasType: 'advanced', fontSize: 16 },
    u_italic: { ...ubuntu, face: 'ubuntu-italic', fontSize: 12, italic: true },
    u_bold_italic: {
        ...ubuntu,
        face: 'ubuntu-bold-italic',
        fontSize: 12,
        italic: true,
    },
    il_button: {
        ...ubuntu,
        face: 'ubuntu-bold',
        fontSize: 10,
        etchingColor: 0xb2ffffff,
        etchingPosition: 'bottom',
    },
    il_heading_1: {
        ...ubuntuBold,
        fontSize: 14,
        kerning: true,
        etchingColor: 0xb2ffffff,
        etchingPosition: 'bottom',
    },
    il_heading_2: {
        ...ubuntuBold,
        etchingColor: 0xb2ffffff,
        etchingPosition: 'bottom',
    },
    id_heading_2: darkHeading,
    navigator_user_count: { ...darkHeading, preserveStrokeWeight: true },
    navigator_action: {
        ...darkHeading,
        etchingColor: 0x3f000000,
        etchingPosition: 'bottom-right',
    },
    id_frame_title: {
        ...ubuntu,
        face: 'ubuntu-condensed',
        fontSize: 12,
        color: 0xffffff,
    },
    regular: { ...volter, face: 'volter' },
    bold: { ...volter, face: 'volter-bold' },
    regular_advanced: { ...volterAdvanced, face: 'volter' },
    bold_advanced: { ...volterAdvanced, face: 'volter-bold' },
    frame_title: { ...volter, face: 'volter-bold', color: 0xffffff },
} satisfies Readonly<Record<string, FlashLabelStyle>>;

export type FlashLabelStyleName = keyof typeof flashLabelStyles;

const fallbackFamilies: Readonly<Record<string, string>> = {
    'ubuntu-condensed': 'GameUbuntu, sans-serif',
    volter: 'Goldfish, monospace',
    'volter-bold': 'GoldfishBold, monospace',
};

/** Browser font shorthand for text that the captured face cannot paint. */
export function flashLabelFallbackFont(face: string, format: FlashLabelFormat): string {
    const family = fallbackFamilies[face] ?? 'Ubuntu, sans-serif';
    const style = format.italic || face.includes('italic') ? 'italic' : 'normal';
    const weight = face.includes('bold') ? 'bold' : 'normal';
    return `${style} ${weight} ${format.fontSize}px ${family}`;
}
