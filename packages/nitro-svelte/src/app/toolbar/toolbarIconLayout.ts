// Bitmap viewports and hit heights from scripts/layouts/sources/toolbar.xml.
export const TOOLBAR_ICON_LAYOUT: Readonly<
    Record<
        string,
        { height: number; x: number; y: number; width: number; bitmapHeight: number }
    >
> = {
    'icon-habbo': { height: 41, x: 8, y: 5, width: 28, bitmapHeight: 28 },
    'icon-rooms': { height: 41, x: 0, y: 5, width: 44, bitmapHeight: 30 },
    'icon-progression': { height: 41, x: 0, y: 0, width: 44, bitmapHeight: 37 },
    'icon-catalog': { height: 41, x: 4, y: 1, width: 37, bitmapHeight: 37 },
    'icon-builders-club': { height: 41, x: 5, y: 1, width: 35, bitmapHeight: 37 },
    'icon-inventory': { height: 43, x: 0, y: 0, width: 44, bitmapHeight: 41 },
    'icon-me-circle': { height: 45, x: 0, y: -1, width: 45, bitmapHeight: 45 },
    'icon-wired': { height: 45, x: 3, y: 0, width: 38, bitmapHeight: 45 },
    'icon-camera': { height: 45, x: 3, y: 0, width: 38, bitmapHeight: 45 },
};
