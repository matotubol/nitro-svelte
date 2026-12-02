import { Short } from '@nitrodevco/nitro-api';
import { NotificationDialogMessage } from '@nitrodevco/nitro-packets';
import { afterEach, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '#base/runtime/config/config.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { incomingPacketFor } from '#base/runtime/net/packetRegistry';
import { appendBytes, decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import { notifications } from '../notifications.state.svelte';
import { resolveNotificationDialog } from '../resolveNotificationDialog';

afterEach(() => {
    config.set({});
    notifications.clear();
});

const parse = (frame: ArrayBuffer) =>
    new NotificationDialogMessage().parse(decodePackets(frame).wrappers[0]);

it('reads header 1702 with zero or multiple UTF-8 string pairs', () => {
    expect(incomingPacketFor(1702)).toBe(NotificationDialogMessage);
    expect(parse(encodePacket(1702, ['hotel.notice', 0]))).toEqual({
        type: 'hotel.notice',
        parameters: {},
    });
    const decoded = parse(
        encodePacket(1702, [
            'hotel.notice',
            3,
            'message',
            'Hôtel',
            'image',
            '',
            '__proto__',
            'literal',
        ]),
    );
    expect(Object.entries(decoded.parameters)).toEqual([
        ['message', 'Hôtel'],
        ['image', ''],
        ['__proto__', 'literal'],
    ]);
});

it('uses the original placement icon for omitted or empty image parameters and honours an explicit image', () => {
    config.set({ 'notification.furni_placement_error': '{"display":"BUBBLE"}' });
    const variants: Record<string, string>[] = [{}, { image: '' }];
    for (const parameters of variants) {
        notifications.receiveDialog({
            type: 'furni_placement_error',
            parameters: { message: 'Placement refused', ...parameters },
        });
    }
    const imageUrl = '/assets/flash/notifications/furni_placement_error.png';
    expect(notifications.items.map(item => item.icon)).toEqual([
        { imageUrl },
        { imageUrl },
    ]);
    expect(notifications.dialogs).toHaveLength(0);
    const explicit = resolveNotificationDialog({
        type: 'furni_placement_error',
        parameters: { image: 'if_icon_temp_png' },
    });
    expect(explicit.imageUrl).toBe('/assets/flash/notifications/if_icon_temp_png.png');
});

it('rejects malformed counts, trailing bytes, and strings spilling into the next frame', () => {
    expect(() => parse(encodePacket(1702, ['x', -1]))).toThrow();
    expect(() => parse(encodePacket(1702, ['x', 0, 'extra']))).toThrow();
    const incomplete = encodePacket(1702, ['x', 1, 'title', new Short(4)]);
    const next = encodePacket(1702, ['other', 0]);
    const [first, second] = decodePackets(appendBytes(incomplete, next)).wrappers;
    expect(() => new NotificationDialogMessage().parse(first)).toThrow();
    expect(new NotificationDialogMessage().parse(second).type).toBe('other');
});

it('queues popups with localized text, illustration and supported action in arrival order', () => {
    config.set({ 'image.library.url': '/c_images/' });
    i18n.merge({
        'notification.hotel.notice.title': 'Hotel news',
        'notification.hotel.notice.message': 'Hello %name%\\rWelcome, %name%!',
    });
    notifications.receiveDialog(
        parse(
            encodePacket(1702, [
                'hotel.notice',
                2,
                'name',
                '$&',
                'linkUrl',
                'event:navigator/goto/42',
            ]),
        ),
    );
    notifications.receiveDialog({ type: 'other', parameters: { title: 'Next' } });
    expect(notifications.dialogs[0]).toMatchObject({
        title: 'Hotel news',
        message: 'Hello $&\nWelcome, $&!',
        imageUrl: '/c_images/notifications/hotel_notice.png',
        link: { kind: 'event', path: 'navigator/goto/42' },
    });
    notifications.dismissDialog(notifications.dialogs[0].id);
    expect(notifications.dialogs[0].title).toBe('Next');
    notifications.clear();
    expect(notifications.dialogs).toHaveLength(0);
});

it('honours hotel overrides and keeps BUBBLE delivery in the notification stack', () => {
    config.set({
        'notification.currency_reward':
            '{"display":"BUBBLE","image":"if_icon_temp_png"}',
    });
    notifications.receiveDialog({
        type: 'currency_reward',
        parameters: {
            display: 'POP_UP',
            message: '10 credits',
            image: 'another.png',
        },
    });
    expect(notifications.dialogs).toHaveLength(0);
    expect(notifications.items).toMatchObject([
        {
            message: '10 credits',
            icon: { imageUrl: '/assets/flash/notifications/if_icon_temp_png.png' },
        },
    ]);
});

it('resolves a supplied image and ignores malformed config and unsupported link schemes', () => {
    config.set({
        'image.library.url': 'https://hotel.example/images/',
        'notification.notice': 'invalid',
    });
    const notice = resolveNotificationDialog({
        type: 'notice',
        parameters: {
            image: '${image.library.url}album1584/WIRD2.png',
            linkUrl: 'javascript:void(0)',
            alertStyle: 'critical',
        },
    });
    expect(notice).toMatchObject({
        imageUrl: 'https://hotel.example/images/album1584/WIRD2.png',
        critical: true,
        link: undefined,
    });
});

it('keeps the call-for-help receipt on the simple alert path with its FAQ link', () => {
    i18n.merge({
        'help.cfh.sent.title': 'Report sent',
        'help.main.faq.link.text': 'FAQ',
    });
    config.set({ 'notification.cfh.created': '{"display":"BUBBLE"}' });
    const receipt = resolveNotificationDialog({
        type: 'cfh.created',
        parameters: {
            message: 'Report received\\rThank you',
            linkUrl: 'https://hotel.example/faq',
        },
    });
    expect(receipt).toMatchObject({
        mode: 'helpReceipt',
        title: 'Report sent',
        message: 'Report received\nThank you',
        imageUrl: '/assets/flash/notifications/frank-neutral.png',
        linkTitle: 'FAQ',
        link: { kind: 'external', url: 'https://hotel.example/faq' },
    });
});

it('disabling notification bubbles still allows modal dialogs', () => {
    notifications.bubblesEnabled = false;
    notifications.receiveDialog({ type: 'one', parameters: { display: 'BUBBLE' } });
    notifications.receiveDialog({ type: 'two', parameters: { title: 'Modal' } });
    expect(notifications.items).toHaveLength(0);
    expect(notifications.dialogs).toHaveLength(1);
});

it('shows the private respect packet in the same stack as level-ups', () => {
    const hotelConfig: unknown = JSON.parse(
        readFileSync(
            new URL('../../../../public/config/nitro-config.json', import.meta.url),
            'utf8',
        ),
    );
    if (
        !hotelConfig ||
        typeof hotelConfig !== 'object' ||
        !('notification.respect.received' in hotelConfig)
    )
        throw new Error('Missing received-respect notification configuration');
    config.set({
        'notification.respect.received': hotelConfig['notification.respect.received'],
    });
    i18n.merge({ 'notifications.text.respect.1': 'Respect! You have been respected.' });
    notifications.receiveDialog(
        parse(encodePacket(1702, ['respect.received', 1, 'count', '3'])),
    );
    expect(notifications.dialogs).toHaveLength(0);
    expect(notifications.items).toMatchObject([
        {
            message: 'Respect! You have been respected.',
            icon: { imageUrl: '/assets/flash/notifications/if_icon_temp_png.png' },
        },
    ]);
});
