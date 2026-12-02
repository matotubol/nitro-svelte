export type SkinState = 'default' | 'hovering' | 'pressed' | 'disabled';

export type SkinStates<T> = Readonly<{
    default: T;
    hovering?: T;
    pressed?: T;
    selected?: T;
    disabled?: T;
}>;

export interface SkinDefinition {
    readonly states: SkinStates<string>;
    /** CSS order: top, right, bottom, left. Draw on a decorative layer. */
    readonly slice: string;
    readonly width: string;
    readonly padding: string;
    readonly minWidth: string;
    readonly minHeight: string;
    readonly maxHeight: string;
    readonly textColor: string;
}

const classicButton = {
    slice: '3 3 3 3 fill',
    width: '3px 3px 3px 3px',
    padding: '4px 8px',
    minWidth: '20px',
    minHeight: '22px',
    maxHeight: 'none',
    textColor: '#000000',
} as const;

const shinyButton = {
    ...classicButton,
    slice: '5 fill',
    width: '5px',
    padding: '2px 8px 3px',
    states: {
        default: 'var(--button-3-default-src)',
        hovering: 'var(--button-3-hovering-src)',
        pressed: 'var(--button-3-pressed-src)',
        disabled: 'var(--button-3-disabled-src)',
    },
} as const;

// Flash styles 3, 5 and 6 share the same four bitmaps. The white caption
// layout on 5 and 6 has its own margins.
const shinyThick = {
    ...classicButton,
    slice: '5 fill',
    width: '5px',
    padding: '2px 10px 3px',
    states: {
        default: 'var(--buttonthick-3-default-src)',
        hovering: 'var(--buttonthick-3-hovering-src)',
        pressed: 'var(--buttonthick-3-pressed-src)',
        disabled: 'var(--buttonthick-3-disabled-src)',
    },
} as const;
const shinyThickWhite = {
    ...shinyThick,
    padding: '5px 10px 6px',
    textColor: '#ffffff',
} as const;

const classicTab = {
    slice: '5 5 2 5 fill',
    width: '5px 5px 0px 5px',
    padding: '2px 8px 4px',
    minWidth: '20px',
    minHeight: '22px',
    maxHeight: 'none',
    textColor: '#000000',
} as const;

const whiteTabStates = {
    default: 'var(--tabbutton-0-default-src)',
    hovering: 'var(--tabbutton-0-hovering-src)',
    selected: 'var(--tabbutton-0-selected-src)',
} as const;

/** Flash style IDs and slice metrics from the React Button/TabButton skin tables. */
export const SKINS = {
    groupButton: Object.fromEntries(
        ['left', 'center', 'right'].map((position, index) => [
            index,
            {
                ...classicButton,
                slice: position === 'left' ? '3 fill' : '3 3 3 1 fill',
                width: position === 'left' ? '3px' : '3px 3px 3px 1px',
                padding: '0px 8px',
                minHeight: '21px',
                states: {
                    default: `url('/assets/images/buttongroup${position}/0-default.png')`,
                    hovering: `url('/assets/images/buttongroup${position}/0-hovering.png')`,
                    selected: `url('/assets/images/buttongroup${position}/0-selected.png')`,
                    disabled: `url('/assets/images/buttongroup${position}/0-disabled.png')`,
                },
            },
        ]),
    ),
    buttonThick: {
        0: {
            ...classicButton,
            slice: '4 fill',
            width: '4px',
            minWidth: '8px',
            minHeight: '21px',
            states: {
                default: 'var(--buttonthick-0-default-src)',
                hovering: 'var(--buttonthick-0-hovering-src)',
                pressed: 'var(--buttonthick-0-pressed-src)',
                disabled: 'var(--buttonthick-0-disabled-src)',
            },
        },
        3: shinyThick,
        5: shinyThickWhite,
        6: shinyThickWhite,
    },
    button: {
        0: {
            ...classicButton,
            padding: '2px 8px',
            minWidth: '0px',
            minHeight: '0px',
            states: {
                default: 'var(--button-0-default-src)',
                hovering: 'var(--button-0-hovering-src)',
                pressed: 'var(--button-0-pressed-src)',
                disabled: 'var(--button-0-disabled-src)',
            },
        },
        1: {
            ...classicButton,
            textColor: '#ffffff',
            // This skin has no pressed artwork; use its default image.
            states: {
                default: 'var(--button-1-default-src)',
                hovering: 'var(--button-1-hovering-src)',
                disabled: 'var(--button-1-disabled-src)',
            },
        },
        2: {
            ...classicButton,
            states: {
                default: 'var(--button-2-default-src)',
                hovering: 'var(--button-2-hovering-src)',
                pressed: 'var(--button-2-pressed-src)',
                disabled: 'var(--button-2-disabled-src)',
            },
        },
        3: shinyButton,
        5: { ...shinyButton, textColor: '#ffffff' },
    },
    // Element description: container_button 4/5 share shiny_large, unlike button 5.
    containerButton: {
        0: {
            ...classicButton,
            states: {
                default: "url('/assets/images/containerbutton/0-default.png')",
                hovering: "url('/assets/images/containerbutton/0-hovering.png')",
                pressed: "url('/assets/images/containerbutton/0-pressed.png')",
                disabled: "url('/assets/images/containerbutton/0-disabled.png')",
            },
        },
        3: shinyThick,
        7: shinyButton,
        5: {
            ...classicButton,
            slice: '6 6 7 6 fill',
            width: '6px 6px 7px 6px',
            padding: '0px',
            states: {
                default: "url('/assets/images/containerbutton/4-default.png')",
                hovering: "url('/assets/images/containerbutton/4-hovering.png')",
                pressed: "url('/assets/images/containerbutton/4-pressed.png')",
                disabled: "url('/assets/images/containerbutton/4-disabled.png')",
            },
        },
    },
    tabButton: {
        0: { ...classicTab, states: whiteTabStates },
        1: {
            ...classicTab,
            textColor: '#ffffff',
            states: {
                default: 'var(--tabbutton-1-default-src)',
                hovering: 'var(--tabbutton-1-hovering-src)',
                selected: 'var(--tabbutton-1-selected-src)',
            },
        },
        2: { ...classicTab, states: whiteTabStates },
        3: {
            ...classicTab,
            slice: '0 9 0 9 fill',
            width: '0px 9px 0px 9px',
            padding: '0px 10px',
            minWidth: '0px',
            minHeight: '32px',
            maxHeight: '32px',
            states: {
                default: 'var(--tabbutton-3-default-src)',
                hovering: 'var(--tabbutton-3-hovering-src)',
                selected: 'var(--tabbutton-3-selected-src)',
            },
        },
    },
} as const satisfies Record<string, Record<number, SkinDefinition>>;

export type SkinFamily = keyof typeof SKINS;
export type SkinVariant<F extends SkinFamily> = keyof (typeof SKINS)[F];

/** The skin's available artwork determines fallback, including selected while disabled. */
export const resolveSkinState = <T>(
    states: SkinStates<T>,
    state: SkinState,
    selected = false,
): T => {
    if (state === 'disabled' && states.disabled !== undefined) return states.disabled;
    if ((selected || state === 'pressed') && states.selected !== undefined)
        return states.selected;
    if (state === 'pressed' && states.pressed !== undefined) return states.pressed;
    if (state === 'hovering' && states.hovering !== undefined) return states.hovering;
    return states.default;
};

const familyPrefix: Record<SkinFamily, string> = {
    groupButton: 'group-button',
    containerButton: 'container-button',
    buttonThick: 'button-thick',
    button: 'button',
    tabButton: 'tab-button',
};

const skinProperties = (skin: SkinDefinition): Record<string, string> => ({
    'default-image': skin.states.default,
    'hover-image': resolveSkinState(skin.states, 'hovering'),
    'pressed-image': resolveSkinState(skin.states, 'pressed'),
    'selected-image': resolveSkinState(skin.states, 'default', true),
    'selected-hover-image': resolveSkinState(skin.states, 'hovering', true),
    'selected-pressed-image': resolveSkinState(skin.states, 'pressed', true),
    'disabled-image': resolveSkinState(skin.states, 'disabled'),
    'selected-disabled-image': resolveSkinState(skin.states, 'disabled', true),
    slice: skin.slice,
    width: skin.width,
    padding: skin.padding,
    'min-width': skin.minWidth,
    'min-height': skin.minHeight,
    'max-height': skin.maxHeight,
    'text-color': skin.textColor,
});

/** Set only this family, so nested scopes retain other inherited families. */
export const skinVariables = <F extends SkinFamily>(
    family: F,
    variant: SkinVariant<F>,
): string => {
    const variants: Readonly<Partial<Record<PropertyKey, SkinDefinition>>> =
        SKINS[family];
    const skin = variants[variant] ?? SKINS[family][0];
    return Object.entries(skinProperties(skin))
        .map(([name, value]) => `--skin-${familyPrefix[family]}-${name}:${value}`)
        .join(';');
};

/** Bind at the component itself; CSS resolves the nearest inherited family values. */
export const skinBindings = (family: SkinFamily): string =>
    Object.entries(skinProperties(SKINS[family][0]))
        .map(
            ([name, fallback]) =>
                `--skin-${name}:var(--skin-${familyPrefix[family]}-${name},${fallback})`,
        )
        .join(';');
