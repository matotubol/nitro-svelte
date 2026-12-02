import { regionStyle, type LayoutRegion } from '#base/ui/layout/layout';

export function groupRegion(
    box: LayoutRegion & { absoluteX: number; absoluteY: number },
    dx = 0,
    dy = 0,
) {
    return regionStyle(box, { ...box, x: box.absoluteX + dx, y: box.absoluteY + dy });
}
