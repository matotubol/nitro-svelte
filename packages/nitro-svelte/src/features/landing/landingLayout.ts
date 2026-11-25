// habbo-friend-bar-com: landing_view_default_dynamic_layout_xml and dynamic_widget_grid_xml.
export const landingLayout = {
    viewport: { width: 1172, height: 822 },
    grid: {
        x: 256,
        y: 4,
        width: 925,
        height: 767,
        minHeight: 360,
        leftWidth: 500,
        rightWidth: 250,
    },
    gap: { min: 10, header: 80, row: 50, column: 60 },
    backdropInset: 38,
    footerHeight: 50,
    logo: { x: 100, width: 145, height: 200 },
    avatar: { x: 109, y: 620, width: 90, height: 130 },
    bottomSlot: { x: 120, y: 570 },
} as const;

export const landingLayers = [
    'background_back',
    'background_front',
    'background_gradient_top',
    'background_gradient',
    'background_right',
    'background_horizon',
    'background_hotel_top',
    'background_left',
    'background_left_bottom',
] as const;

export const landingColumns = [
    [2, 4],
    [3, 5],
] as const;

export function rowSpacing(
    height: number,
    headerHeight: number,
    rowsHeight: number,
): number {
    const { viewport, grid, gap } = landingLayout;
    const available = Math.max(
        grid.minHeight,
        Math.min(grid.height, height - (viewport.height - grid.height)),
    );
    const overflow = Math.max(
        0,
        headerHeight + gap.header + rowsHeight + gap.row + 2 * gap.min - available,
    );
    return Math.max(gap.min, gap.row - overflow);
}

export function landingTextColor(value: string | undefined, fallback: string): string {
    const hex = value?.trim().replace(/^(#|0x)/i, '');
    if (!hex) return fallback;
    if (/^[\da-f]{6}$/i.test(hex)) return `#${hex}`;
    if (/^[\da-f]{8}$/i.test(hex)) return `#${hex.slice(2)}${hex.slice(0, 2)}`;
    return fallback;
}

export function etchingOffset(position: string | undefined): string {
    switch (position) {
        case 'top':
            return '0 -1px';
        case 'top-left':
            return '-1px -1px';
        case 'top-right':
            return '1px -1px';
        case 'left':
            return '-1px 0';
        case 'right':
            return '1px 0';
        case 'bottom-left':
            return '-1px 1px';
        case 'bottom-right':
            return '1px 1px';
        default:
            return '0 1px';
    }
}
