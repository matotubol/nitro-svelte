import { ColorConverter, type GuildBadgePart } from '@nitrodevco/nitro-api';

import type { GuildEditorDataMessageType } from '@nitrodevco/nitro-packets';

export function groupBadgeLayers(
    parts: readonly GuildBadgePart[],
    editor: GuildEditorDataMessageType | undefined,
    symbol = false,
) {
    return parts.map((part, index) => {
        const options =
            index === 0 && !symbol ? editor?.baseParts : editor?.symbolParts;
        const definition = options?.find(option => option.partId === part.partId);
        const hex = editor?.badgeColors.find(
            option => option.colorId === part.colorId,
        )?.color;
        return {
            definition,
            position: part.position,
            tint:
                hex && /^[a-f\d]{6}$/i.test(hex) ? Number.parseInt(hex, 16) : 0xffffff,
        };
    });
}

// Turbo's badge codes use a second symbol prefix for part IDs 100–199.
export function groupBadgeParts(code: string): GuildBadgePart[] {
    if (!/^b\d{4}[0-8](?:[st]\d{4}[0-8]){0,4}$/.test(code)) return [];
    const parts: GuildBadgePart[] = [];
    for (let start = 0; start < code.length; start += 6) {
        parts.push({
            partId:
                Number(code.slice(start + 1, start + 3)) +
                (code[start] === 't' ? 100 : 0),
            colorId: Number(code.slice(start + 3, start + 5)),
            position: Number(code[start + 5]),
        });
    }
    return parts;
}

export function badgeOffset(cell: number, size: number) {
    return Math.floor(Math.max(0, Math.min(39 - size, 13 * cell + 6.5 - size / 2)));
}

type BadgeColor = { readonly colorId: number; readonly color: string };

// The editor matches the badge�s top and base layers in CIELAB space when first opening the group color selectors.
export function matchingGroupColor(
    id: number | undefined,
    badgeColors: readonly BadgeColor[],
    palette: readonly BadgeColor[],
): number {
    const source = badgeColors.find(color => color.colorId === id);
    if (!source) return 0;
    const lab = ColorConverter.rgb2CieLab(Number.parseInt(source.color, 16));
    let best = 0,
        closest = Infinity;
    for (const entry of palette) {
        const other = ColorConverter.rgb2CieLab(Number.parseInt(entry.color, 16));
        const distance =
            (lab.x - other.x) ** 2 + (lab.y - other.y) ** 2 + (lab.z - other.z) ** 2;
        if (distance < closest) {
            closest = distance;
            best = entry.colorId;
        }
    }
    return best;
}
