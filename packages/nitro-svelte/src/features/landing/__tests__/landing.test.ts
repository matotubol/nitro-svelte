import { afterEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import {
    PromoArticlesMessage,
    GetPromoArticlesComposer,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';
import type { PromoArticle } from '@nitrodevco/nitro-packets';
import { incomingHeaderOf, outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '#base/features/room/api';
import { user } from '#base/features/user/api';
import { landing } from '../landing.state.svelte';
import { landingImage, landingLink } from '../landingLinks';
import { landingTextColor, rowSpacing } from '../landingLayout';
import { mountLanding } from './landingHarness.svelte';

const article = (id: number): PromoArticle => ({
    id,
    title: `Article ${id}`,
    bodyText: 'Body',
    buttonText: 'Open',
    linkType: 1,
    linkContent: 'catalog/open/test',
    imageUrl: 'test.png',
});
let dispose: (() => void) | undefined;
afterEach(() => {
    dispose?.();
    dispose = undefined;
    connectionScope.reset();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

it('decodes the AS3 article fields through the registered wire header', () => {
    expect(incomingHeaderOf(PromoArticlesMessage)).toBe(1655);
    expect(outgoingHeaderOf(GetPromoArticlesComposer)).toBe(2649);
    const wrapper = decodePackets(
        encodePacket(1655, [
            1,
            7,
            'Title',
            'Body',
            'Open',
            1,
            'catalog/open/test',
            'test.png',
        ]),
    ).wrappers[0];
    expect(new PromoArticlesMessage().parse(wrapper).articles).toEqual([
        { ...article(7), title: 'Title' },
    ]);
    expect(wrapper.bytesAvailable).toBe(false);
    expect(new GetPromoArticlesComposer({}).compose()).toEqual([]);
    const invalid = decodePackets(encodePacket(1655, [-1])).wrappers[0];
    expect(() => new PromoArticlesMessage().parse(invalid)).toThrow();
});

it('retains article selection across room visits, clamps shrinking lists and clears on reconnect', () => {
    landing.receiveArticles(Array.from({ length: 12 }, (_, index) => article(index)));
    expect(landing.articles).toHaveLength(10);
    landing.selectArticle(-1);
    expect(landing.selected).toBe(9);
    landing.receiveArticles([article(3)]);
    expect(landing.selected).toBe(0);
    landing.receiveArticles([]);
    expect(landing.articles).toEqual([]);
    connectionScope.reset();
    expect(landing.loaded).toBe(false);
});

it('refreshes once per ten minutes and starts fresh on reconnect', () => {
    vi.useFakeTimers();
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    landing.refresh();
    landing.refresh();
    expect(send).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(600_000);
    landing.refresh();
    expect(send).toHaveBeenCalledTimes(2);
    connectionScope.reset();
    landing.refresh();
    expect(send).toHaveBeenCalledTimes(3);
});

it('keeps article subscriptions alive in rooms and refreshes on return', () => {
    vi.useFakeTimers();
    const subscribe = vi.spyOn(socket, 'subscribe').mockImplementation(() => vi.fn());
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    user.setUserInfo({ ...user.info, userId: 7 });
    dispose = mountLanding();
    flushSync();
    expect(subscribe.mock.calls.map(([packet]) => packet)).toEqual([
        PromoArticlesMessage,
        UserObjectMessage,
    ]);
    expect(send).toHaveBeenCalledOnce();
    room.phase = 'ready';
    flushSync();
    vi.advanceTimersByTime(600_000);
    room.phase = 'idle';
    flushSync();
    expect(send).toHaveBeenCalledTimes(2);
    expect(subscribe).toHaveBeenCalledTimes(2);
});

it('routes supported links and rejects executable or unknown destinations', () => {
    expect(landingLink(0, 'javascript:alert(1)')).toBeUndefined();
    expect(landingLink(2, 'https://example.com')).toBeUndefined();
    expect(landingLink(1, 'catalog/open/rares')).toEqual({
        kind: 'catalog',
        page: 'rares',
    });
    expect(landingLink(1, 'navigator/goto/42')).toEqual({ kind: 'room', id: 42 });
    expect(landingLink(1, 'navigator/goto/NaN')).toBeUndefined();
    expect(landingLink(1, 'unknown/open')).toBeUndefined();
    expect(
        landingImage('${image.library.url}news.png', 'https://example.com/images/'),
    ).toBe('https://example.com/images/news.png');
    expect(landingImage('news.png', '')).toBeUndefined();
    expect(landingImage('news.png', '//images.example.com/c_images/')).toBe(
        'https://images.example.com/c_images/news.png',
    );
    expect(landingImage('//images.example.com/news.png', '')).toBe(
        'https://images.example.com/news.png',
    );
});

it('uses reference row spacing and converts the widget tint from Flash ARGB', () => {
    expect(rowSpacing(822, 0, 2)).toBe(50);
    expect(rowSpacing(700, 70, 440)).toBe(35);
    expect(rowSpacing(600, 100, 360)).toBe(10);
    expect(landingTextColor('0xb2ffffff', '#000000')).toBe('#ffffffb2');
    expect(landingTextColor('invalid', '#000000')).toBe('#000000');
});
