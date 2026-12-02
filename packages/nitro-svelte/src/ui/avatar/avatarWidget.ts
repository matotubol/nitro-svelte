import type { LayoutRegion } from '#base/ui/layout/layout';

const directions = [
    'northeast',
    'east',
    'southeast',
    'south',
    'southwest',
    'west',
    'northwest',
    'north',
];

// These XML fields start at the dimensions of their cropped placeholder.
// AvatarImage repositions the completed bitmap at its own, unscaled size.
export function croppedAvatarWidget(
    region: LayoutRegion & {
        params: number;
        variables: Readonly<Record<string, string>>;
    },
) {
    const headOnly = region.variables['avatar_image:only_head'] === 'true';
    return {
        resizeFrom: region,
        direction: directions.indexOf(
            region.variables['avatar_image:direction'] ?? 'southeast',
        ),
        headOnly,
        offsetY: 0,
        crop: 'avatar' as const,
        placeholder:
            '/assets/flash/profile/icons/placeholder_avatar' +
            (headOnly ? '_head' : '') +
            '_cropped_png.png',
    };
}
