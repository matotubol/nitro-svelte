import type { LayoutRegion } from '#base/ui/layout/layout';
import type { layoutLabelProps } from '#base/ui/layout/xmlText';
type Field = LayoutRegion & Parameters<typeof layoutLabelProps>[0];
type Icon = LayoutRegion & { style: number };
export interface ObjectMenuLayout {
    width: number;
    height: number;
    color: string;
    margins: { top: number; right: number; bottom: number; left: number };
    header: LayoutRegion;
    name: Field;
    relationship: LayoutRegion | null;
    divider: LayoutRegion & { color: string };
    buttons: LayoutRegion;
    spacing: number;
    minimize: LayoutRegion;
    minimizeIcon: Icon;
}
export interface ObjectMenuItem {
    id: string;
    label: string;
    enabled: boolean;
    clubOffer: boolean;
    row: LayoutRegion;
    button: LayoutRegion & { style: 3; color: string };
    field: Field;
    moderate: boolean;
    vip?: Icon;
    arrow?: Icon & { direction: string };
    image?: LayoutRegion & { asset: string };
}
