/** Position against the start, end, or both edges of the original layout. */
export type LayoutAnchor = 'start' | 'end' | 'stretch';

export interface LayoutRegion {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly horizontal?: LayoutAnchor;
    readonly vertical?: LayoutAnchor;
}

/** Design dimensions are measured in CSS pixels; regions retain their edge gaps on resize. */
export interface LayoutDefinition<Name extends string = string> {
    readonly width: number;
    readonly height: number;
    readonly regions: Readonly<Record<Name, LayoutRegion>>;
}

/** Preserve the region-name union when enumerating a typed template. */
export function layoutRegionNames<Name extends string>(
    layout: LayoutDefinition<Name>,
): Name[] {
    return Object.keys(layout.regions) as Name[];
}

function validateNumber(value: number, name: string, nonnegative: boolean): void {
    if (!Number.isFinite(value) || (nonnegative && value < 0)) {
        throw new RangeError(
            `Layout ${name} must be ${nonnegative ? 'nonnegative and ' : ''}finite`,
        );
    }
}

function axisStyle(
    position: number,
    size: number,
    designSize: number,
    anchor: LayoutAnchor,
    start: string,
    end: string,
    dimension: string,
): string {
    const endGap = designSize - position - size;

    switch (anchor) {
        case 'start':
            return `${start}:${position}px;${dimension}:${size}px;`;
        case 'end':
            return `${end}:${endGap}px;${dimension}:${size}px;`;
        case 'stretch':
            return `${start}:${position}px;${end}:${endGap}px;`;
    }
}

/** Resolve design coordinates to native CSS anchors, without resize observers or scaling. */
export function regionStyle(
    layout: Pick<LayoutDefinition, 'width' | 'height'>,
    region: LayoutRegion,
): string {
    validateNumber(layout.width, 'width', true);
    validateNumber(layout.height, 'height', true);
    validateNumber(region.x, 'region x', false);
    validateNumber(region.y, 'region y', false);
    validateNumber(region.width, 'region width', true);
    validateNumber(region.height, 'region height', true);

    return (
        'position:absolute;' +
        axisStyle(
            region.x,
            region.width,
            layout.width,
            region.horizontal ?? 'start',
            'left',
            'right',
            'width',
        ) +
        axisStyle(
            region.y,
            region.height,
            layout.height,
            region.vertical ?? 'start',
            'top',
            'bottom',
            'height',
        )
    );
}

// WindowController.setRectangle shifts auto-sized fields by half their size change
// when these WindowParam flags are set. The hit region itself keeps its bounds.
export function resizedLayoutPosition(
    field: LayoutRegion & { params: number },
    width: number,
    height: number,
) {
    const horizontal = field.params & 0xc0000;
    const vertical = field.params & 0x300000;
    const dw = field.width - width;
    const dh = field.height - height;
    return {
        x:
            field.x +
            (horizontal === 0xc0000
                ? Math.trunc(dw / 2)
                : horizontal === 0x40000
                  ? dw
                  : 0),
        y: Math.trunc(
            field.y + (vertical === 0x300000 ? dh / 2 : vertical === 0x100000 ? dh : 0),
        ),
    };
}
