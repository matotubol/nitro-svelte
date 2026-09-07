/** Native scrollbar artwork and metrics. Skin 100 is vertical; its horizontal fallback is 3. */
const defaultScrollbar = {
    size: '17px',
    'horizontal-size': '17px',
    'horizontal-buttons': 'block',
    'fallback-color': '#b3b3b3 #ececec',
    'vertical-min-height': '20px',
    'vertical-buttons': 'block',
    'vertical-track-background': 'var(--scroll-vertical-track) center / 100% 100%',
    'vertical-track-border': 'none',
    'vertical-slice': '5 0 5 0 fill',
    'horizontal-slice': '0 5 0 5 fill',
    'vertical-repeat': 'stretch repeat',
    'horizontal-repeat': 'repeat stretch',
    'vertical-background': 'none',
    'vertical-hover-background': 'none',
    'vertical-pressed-background': 'none',
    'horizontal-background': 'none',
    'horizontal-hover-background': 'none',
    'horizontal-pressed-background': 'none',
    'vertical-background-clip': 'border-box',
    'vertical-default': 'var(--scrollbarsliderbarvertical-3-default-src)',
    'vertical-hovering': 'var(--scrollbarsliderbarvertical-3-hovering-src)',
    'vertical-pressed': 'var(--scrollbarsliderbarvertical-3-pressed-src)',
    'vertical-track': 'var(--scrollbarslidertrackvertical-3-default-src)',
    'vertical-grip': 'none',
    'vertical-pressed-grip': 'none',
    'horizontal-default': 'var(--scrollbarsliderbarhorizontal-3-default-src)',
    'horizontal-hovering': 'var(--scrollbarsliderbarhorizontal-3-hovering-src)',
    'horizontal-pressed': 'var(--scrollbarsliderbarhorizontal-3-pressed-src)',
    'horizontal-track': 'var(--scrollbarslidertrackhorizontal-3-default-src)',
    'horizontal-grip': 'none',
    'horizontal-pressed-grip': 'none',
    cap: '5',
    'horizontal-cap': '5',
    'arrow-default': '-102px',
    'arrow-horizontal-default': '-96px',
    'arrow-left-default': '-96px',
    'arrow-hover': '-119px',
    'arrow-horizontal-hover': '-112px',
    'arrow-left-hover': '-113px',
    'arrow-active': '-136px',
    'arrow-horizontal-active': '-128px',
    'arrow-left-active': '-130px',
    'arrow-disabled': '-153px',
    'arrow-horizontal-disabled': '-144px',
    'arrow-left-disabled': '-147px',
    'arrow-left-width': '17px',
};

export const SCROLLBAR_SKINS = {
    0: {
        ...defaultScrollbar,
        'vertical-slice': 'var(--scroll-cap) 0',
        'horizontal-slice': '0 var(--scroll-cap)',
        'vertical-repeat': 'stretch',
        'horizontal-repeat': 'stretch',
        'vertical-background':
            "var(--scroll-vertical-grip) 5px 2px / 7px 10px repeat-y, url('/assets/images/scrollbarsliderbarvertical/0-default-fill.png') 0 0 / 17px 1px repeat-y",
        'vertical-hover-background':
            "var(--scroll-vertical-grip), url('/assets/images/scrollbarsliderbarvertical/0-default-fill.png')",
        'vertical-pressed-background':
            "var(--scroll-vertical-pressed-grip), url('/assets/images/scrollbarsliderbarvertical/0-pressed-fill.png')",
        'horizontal-background':
            'var(--scroll-horizontal-grip) center 5px / 10px 7px repeat-x, var(--scroll-horizontal-default) center / 100% 100% no-repeat',
        'horizontal-hover-background':
            'var(--scroll-horizontal-grip), var(--scroll-horizontal-hovering)',
        'horizontal-pressed-background':
            'var(--scroll-horizontal-pressed-grip), var(--scroll-horizontal-pressed)',
        'vertical-background-clip': 'padding-box',
        'vertical-default': 'var(--scrollbarsliderbarvertical-0-default-src)',
        'vertical-hovering': 'var(--scrollbarsliderbarvertical-0-default-src)',
        'vertical-pressed': 'var(--scrollbarsliderbarvertical-0-pressed-src)',
        'vertical-track': 'var(--scrollbarslidertrackvertical-0-default-src)',
        'vertical-grip': 'var(--scrollbarsliderbarvertical-0-default-grd-src)',
        'vertical-pressed-grip': 'var(--scrollbarsliderbarvertical-0-pressed-grd-src)',
        'horizontal-default': 'var(--scrollbarsliderbarhorizontal-0-default-src)',
        'horizontal-hovering': 'var(--scrollbarsliderbarhorizontal-0-default-src)',
        'horizontal-pressed': 'var(--scrollbarsliderbarhorizontal-0-pressed-src)',
        'horizontal-track': 'var(--scrollbarslidertrackhorizontal-0-default-src)',
        'horizontal-grip': 'var(--scrollbarsliderbarhorizontal-0-default-grd-src)',
        'horizontal-pressed-grip':
            'var(--scrollbarsliderbarhorizontal-0-pressed-grd-src)',
        cap: '2',
        'horizontal-cap': '2',
        'arrow-default': '0px',
        'arrow-horizontal-default': '0px',
        'arrow-left-default': '0px',
        'arrow-hover': '0px',
        'arrow-horizontal-hover': '0px',
        'arrow-left-hover': '0px',
        'arrow-active': '-17px',
        'arrow-horizontal-active': '-16px',
        'arrow-left-active': '-16px',
        'arrow-disabled': '-34px',
        'arrow-horizontal-disabled': '-32px',
        'arrow-left-disabled': '-32px',
        'arrow-left-width': '16px',
    },
    1: {
        ...defaultScrollbar,
        'vertical-slice': 'var(--scroll-cap) 0',
        'horizontal-slice': '0 var(--scroll-cap)',
        'vertical-repeat': 'stretch',
        'horizontal-repeat': 'stretch',
        'vertical-background':
            'var(--scroll-vertical-grip) 5px center / 7px 10px repeat-y, var(--scroll-vertical-default) center / 100% 100% no-repeat',
        'vertical-hover-background':
            'var(--scroll-vertical-grip), var(--scroll-vertical-hovering)',
        'vertical-pressed-background':
            'var(--scroll-vertical-pressed-grip), var(--scroll-vertical-pressed)',
        'horizontal-background':
            'var(--scroll-horizontal-grip) center 5px / 10px 7px repeat-x, var(--scroll-horizontal-default) center / 100% 100% no-repeat',
        'horizontal-hover-background':
            'var(--scroll-horizontal-grip), var(--scroll-horizontal-hovering)',
        'horizontal-pressed-background':
            'var(--scroll-horizontal-pressed-grip), var(--scroll-horizontal-pressed)',
        'vertical-default': 'var(--scrollbarsliderbarvertical-1-default-src)',
        'vertical-hovering': 'var(--scrollbarsliderbarvertical-1-default-src)',
        'vertical-pressed': 'var(--scrollbarsliderbarvertical-1-default-src)',
        'vertical-track': 'var(--scrollbarslidertrackvertical-1-default-src)',
        'vertical-grip': 'var(--scrollbarsliderbarvertical-1-default-grd-src)',
        'vertical-pressed-grip': 'var(--scrollbarsliderbarvertical-1-default-grd-src)',
        'horizontal-default': 'var(--scrollbarsliderbarhorizontal-1-default-src)',
        'horizontal-hovering': 'var(--scrollbarsliderbarhorizontal-1-default-src)',
        'horizontal-pressed': 'var(--scrollbarsliderbarhorizontal-1-default-src)',
        'horizontal-track': 'var(--scrollbarslidertrackhorizontal-1-default-src)',
        'horizontal-grip': 'var(--scrollbarsliderbarhorizontal-1-default-grd-src)',
        'horizontal-pressed-grip':
            'var(--scrollbarsliderbarhorizontal-1-default-grd-src)',
        cap: '2',
        'horizontal-cap': '2',
        'arrow-default': '-51px',
        'arrow-horizontal-default': '-48px',
        'arrow-left-default': '-48px',
        'arrow-hover': '-51px',
        'arrow-horizontal-hover': '-48px',
        'arrow-left-hover': '-48px',
        'arrow-active': '-68px',
        'arrow-horizontal-active': '-64px',
        'arrow-left-active': '-64px',
        'arrow-disabled': '-85px',
        'arrow-horizontal-disabled': '-80px',
        'arrow-left-disabled': '-80px',
        'arrow-left-width': '16px',
    },
    3: defaultScrollbar,
    100: {
        ...defaultScrollbar,
        size: '9px',
        'vertical-min-height': '9px',
        'vertical-buttons': 'none',
        'vertical-track-background': 'none',
        'vertical-track-border':
            'var(--scrollbarslidertrackhorizontal-100-default-src) 2 0 fill / 2px 0 stretch',
        'vertical-slice': '4 0 fill',
        'vertical-repeat': 'stretch',
        'vertical-default': 'var(--scrollbarsliderbarvertical-100-default-src)',
        'vertical-hovering': 'var(--scrollbarsliderbarvertical-100-default-src)',
        'vertical-pressed': 'var(--scrollbarsliderbarvertical-100-default-src)',
        cap: '4',
    },
    // illumina_dark_skin_scrollbar_xml: 9px art, 4px thumb caps, no arrows.
    illuminaDark: {
        ...defaultScrollbar,
        size: '9px',
        'horizontal-size': '9px',
        'horizontal-buttons': 'none',
        'fallback-color': '#686868 #252525',
        'vertical-min-height': '9px',
        'vertical-buttons': 'none',
        'vertical-track-background': 'none',
        'vertical-track-border':
            "url('/assets/images/scrollbar-illumina-dark/vertical-track.png') 3 0 fill / 3px 0 stretch",
        'vertical-slice': '4 0 fill',
        'horizontal-slice': '0 4 fill',
        'vertical-repeat': 'stretch',
        'horizontal-repeat': 'stretch',
        'vertical-default':
            "url('/assets/images/scrollbar-illumina-dark/vertical-thumb.png')",
        'vertical-hovering':
            "url('/assets/images/scrollbar-illumina-dark/vertical-thumb.png')",
        'vertical-pressed':
            "url('/assets/images/scrollbar-illumina-dark/vertical-thumb.png')",
        'horizontal-default':
            "url('/assets/images/scrollbar-illumina-dark/horizontal-thumb.png')",
        'horizontal-hovering':
            "url('/assets/images/scrollbar-illumina-dark/horizontal-thumb.png')",
        'horizontal-pressed':
            "url('/assets/images/scrollbar-illumina-dark/horizontal-thumb.png')",
        'horizontal-track':
            "url('/assets/images/scrollbar-illumina-dark/horizontal-track.png')",
        cap: '4',
        'horizontal-cap': '4',
    },
} as const;

export type ScrollbarVariant = keyof typeof SCROLLBAR_SKINS;

// Expand local references before inheritance: --scroll-* only exists on the viewport,
// whereas family variables can be declared on an ancestor Theme or panel.
const scrollbarProperties = (variant: ScrollbarVariant): [string, string][] => {
    const skin: Record<string, string> = SCROLLBAR_SKINS[variant];
    const resolve = (value: string): string =>
        value.replace(/var\(--scroll-([\w-]+)\)/g, (_, name: string) =>
            resolve(skin[name]),
        );
    return Object.entries(skin).map(([name, value]) => [name, resolve(value)]);
};

/** Write a complete family so nested scopes reset artwork, caps and arrow visibility. */
export const scrollbarVariables = (variant: ScrollbarVariant): string =>
    scrollbarProperties(variant)
        .map(([name, value]) => `--skin-scrollbar-${name}:${value}`)
        .join(';');

/** Resolve family values on the viewport, where dependent CSS variables are defined. */
export const scrollbarBindings = (): string =>
    scrollbarProperties(3)
        .map(
            ([name, fallback]) =>
                `--scroll-${name}:var(--skin-scrollbar-${name},${fallback})`,
        )
        .join(';');
