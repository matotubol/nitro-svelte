// Generated from catalogDefault.xml (layout layout_default_ubuntu).
// Run bun run layouts:import to regenerate; do not edit by hand.
import type { LayoutDefinition } from '#base/theme/layouts/layout';

export const catalogDefaultLayout = {
    width: 360,
    height: 460,
    regions: {
        preview: {
            x: 0,
            y: 0,
            width: 360,
            height: 240,
            horizontal: 'stretch',
            vertical: 'start',
        },
        offers: {
            x: 0,
            y: 245,
            width: 360,
            height: 155,
            horizontal: 'stretch',
            vertical: 'stretch',
        },
        purchase: {
            x: 0,
            y: 405,
            width: 360,
            height: 55,
            horizontal: 'stretch',
            vertical: 'end',
        },
    },
} satisfies LayoutDefinition<'preview' | 'offers' | 'purchase'>;
