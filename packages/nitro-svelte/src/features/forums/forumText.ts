import { GuildForumState } from '@nitrodevco/nitro-api';
import type { ForumDataMessageType } from '@nitrodevco/nitro-packets';
import { externalLink, internalLink } from '#base/features/navigation/api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

export function canSeeContent(
    state: GuildForumState,
    forum: ForumDataMessageType | null,
): boolean {
    return (
        state <= GuildForumState.Restored ||
        Boolean(
            forum &&
            !forum.moderateError &&
            (state !== GuildForumState.HiddenByStaff || forum.isStaff),
        )
    );
}

const units = [
    [31536000, 'year'],
    [2592000, 'month'],
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
    [1, 'second'],
] as const;
export function forumAge(seconds: number): string {
    const [size, unit] = units.find(([limit]) => seconds > limit) ?? units[5];
    const amount = Math.max(0, Math.round(seconds / size));
    const label = rowDetails(
        'friendlytime.' + unit + 's.ago',
        amount + ' ' + unit + (amount === 1 ? '' : 's') + ' ago',
        { amount: String(amount) },
    );
    return label.replace(
        /%\{AMOUNT\|([^|}]*)\|([^|}]*)\|([^}]*)\}/gi,
        (_, zero: string, one: string, many: string) =>
            (amount === 0 ? zero : amount === 1 ? one : many).replaceAll(
                '%%',
                String(amount),
            ),
    );
}

export function rowDetails(
    key: string,
    fallback: string,
    values: Record<string, string> = {},
): string {
    // Some hotel text exports truncate anchor captions at the first equals sign.
    // Strip label markup before substituting player-supplied names.
    const stripped = i18n.t(key, fallback).replace(/<\/?(?:a|u|b)\b[^>]*>/gi, '');
    const label = /<(?:a|u|b)\b/i.test(stripped) ? fallback : stripped;
    return label.replace(
        /%([^%\s]+)%/g,
        (token, name: string) => values[name.toLowerCase()] ?? token,
    );
}

export function forumHelpLink() {
    const caption = i18n.t('groupforum.compose.formatting_help', '');
    const anchor = /<a\b[^>]*?\bhref\s*=\s*(["'])([^"']+)\1[^>]*>([^<]+)<\/a>/i.exec(
        caption,
    );
    if (!anchor) return undefined;
    const [, , href, text] = anchor;
    const link = href.startsWith('event:')
        ? internalLink(href.slice(6))
        : externalLink(href);
    return link ? { text, link } : undefined;
}
