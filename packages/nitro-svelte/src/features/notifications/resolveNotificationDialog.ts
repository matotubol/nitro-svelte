import type { NotificationDialogMessageType } from '@nitrodevco/nitro-packets';
import { externalLink } from '#base/features/navigation/api';
import { config } from '#base/runtime/config/config.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { notificationImage } from './notificationImage';

function configuredParameters(value: unknown): Record<string, string> {
    if (typeof value === 'string') {
        try {
            value = JSON.parse(value);
        } catch {
            return {};
        }
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, String(entry)]),
    );
}

function notificationLink(destination: string, bubble: boolean) {
    if (destination.startsWith('event:'))
        return { kind: 'event' as const, path: destination.slice(6) };
    if (bubble && destination) return { kind: 'event' as const, path: destination };
    return externalLink(destination);
}

export function resolveNotificationDialog({
    type,
    parameters,
}: NotificationDialogMessageType) {
    if (type === 'cfh.created') {
        return {
            mode: 'helpReceipt' as const,
            title: i18n.t('help.cfh.sent.title'),
            message: i18n.interpolate(
                (Object.hasOwn(parameters, 'message')
                    ? parameters.message
                    : ''
                ).replaceAll('\\r', '\n'),
            ),
            imageUrl: '/assets/flash/notifications/frank-neutral.png',
            link: notificationLink(
                Object.hasOwn(parameters, 'linkUrl') ? parameters.linkUrl : '',
                false,
            ),
            linkTitle: i18n.t('help.main.faq.link.text'),
            critical: false,
        };
    }
    const key = `notification.${type}`;
    // The hotel's per-type settings take precedence over the packet.
    const parts = { ...parameters, ...configuredParameters(config.values[key]) };
    const text = (part: string, fallback?: string) =>
        parts[part] ?? i18n.t(`${key}.${part}`, fallback, parts);
    const bubble = parts.display === 'BUBBLE';
    const destination = text('linkUrl', '');
    return {
        mode: bubble ? ('bubble' as const) : ('popup' as const),
        title: i18n.interpolate(text('title')),
        message: i18n.interpolate(
            bubble ? text('message') : text('message').replaceAll('\\r', '\n'),
        ),
        imageUrl: notificationImage(type, parts.image),
        link: notificationLink(destination, bubble),
        linkTitle: i18n.interpolate(text('linkTitle', '')) || destination,
        critical: parts.alertStyle === 'critical',
    };
}
