import { config } from '#base/runtime/config/config.state.svelte';

const bitmaps = new Set([
    'chests_icon_chest_capacity_exceeds',
    'chests_icon_chest_donation',
    'chests_icon_chest_empty',
    'chests_icon_chest_full',
    'chests_icon_chest_wired_transaction',
    'chests_icon_chest_withdraw',
    'chests_icon_rejected',
    'chests_icon_successful',
    'chests_icon_trading_error',
    'icon_curator_stamp_large_png',
    'icon_daily_tasks_png',
    'icon_wired_error_png',
    'icon_wired_notification_png',
    'icon_wired_warning_png',
    'if_icon_diamond_png',
    'if_icon_duckets_png',
    'if_icon_earning_png',
    'if_icon_friend_bg_blue_png',
    'if_icon_hc_png',
    'if_icon_loyalty_png',
    'if_icon_ltd_png',
    'if_icon_recycler_png',
    'if_icon_temp_png',
    'if_icon_vip_png',
]);

export function notificationImage(type: string, image?: string): string | undefined {
    // This image-library default is bundled with the client. A nonempty packet
    // or hotel override still takes precedence, as in HabboNotifications.
    if (!image && type === 'furni_placement_error')
        return '/assets/flash/notifications/furni_placement_error.png';
    let value =
        image ||
        '${image.library.url}notifications/' + type.replaceAll('.', '_') + '.png';
    if (bitmaps.has(value)) return `/assets/flash/notifications/${value}.png`;
    for (let pass = 0; pass < 3 && value.includes('${'); pass++) {
        const expanded = value.replace(
            /\$\{([^}]*)\}/g,
            (token, key: string) => config.getString(key) ?? token,
        );
        if (value === expanded) return undefined;
        value = expanded;
    }
    if (!value || value.includes('${')) return undefined;
    try {
        const url = new URL(value, 'https://relative.invalid/');
        if (url.protocol === 'http:' || url.protocol === 'https:') return value;
    } catch {
        /* Invalid asset URLs leave the notification text visible. */
    }
    return undefined;
}
