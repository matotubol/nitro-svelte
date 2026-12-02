import { MapDataType, StringDataType, type GuildInfo } from '@nitrodevco/nitro-api';
import { config } from '#base/runtime/config/config.state.svelte';

export function furniturePalette(className: string | undefined): string[] {
    if (!className) return [];
    const mapping = config.getString('recolorable_bc.palette_to_furni') ?? '';
    let palette = 'default';
    for (const entry of mapping.split(';')) {
        const [name, items = ''] = entry.split('=');
        if (items.split(',').some(item => item.trim() === className))
            palette = name.trim();
    }
    const colors = config.getString('recolorable_bc.palette.' + palette) ?? '';
    return [
        ...new Set(
            colors
                .split(',')
                .map(value => value.trim().toLowerCase())
                .filter(value => /^[0-9a-f]{6}$/.test(value)),
        ),
    ];
}

export function colorPreviewData(color: string) {
    const rgb = Number.parseInt(color, 16);
    const data = new MapDataType();
    Object.assign(data.data, {
        state: '0',
        r: String(rgb >> 16),
        g: String((rgb >> 8) & 255),
        b: String(rgb & 255),
    });
    return data;
}

export function guildPreviewData(group: GuildInfo) {
    const data = new StringDataType();
    data.setValue([
        '0',
        String(group.groupId),
        group.badgeCode,
        group.primaryColor,
        group.secondaryColor,
    ]);
    return data;
}

export function badgePreviewData(code: string) {
    const data = new StringDataType();
    data.setValue(['0', code, '', '']);
    return data;
}
