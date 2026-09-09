import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    GetBadgesComposer,
    GetSelectedBadgesComposer,
    SetActivatedBadgesComposer,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/runtime/config/config.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { user } from '#base/features/user/api';
import { BadgeInventoryFragments, COMMON_BADGE_RARITIES } from '../inventoryBadge';
import type { InventoryBadge } from '../inventoryBadge';
import { inventoryBadges as state } from '../inventoryBadges.state.svelte';

const badge = (id: number, rarity = 0, code = 'TEST_' + id): InventoryBadge => ({
    id,
    code,
    rarity,
    ownerCount: 12,
});
const equipped = (id: number, slot = id) => ({ ...badge(id), slot });
afterEach(() => {
    vi.restoreAllMocks();
    connectionScope.reset();
    config.set({});
    vi.useRealTimers();
});

describe('badge inventory lifecycle', () => {
    it('requests the list and own equipment once, and requests again after reconnect', () => {
        user.setUserInfo({ ...user.info, userId: 7 });
        const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
        state.requestBadges();
        state.requestBadges();
        expect(send.mock.calls.map(([packet]) => packet.constructor)).toEqual([
            GetBadgesComposer,
            GetSelectedBadgesComposer,
        ]);
        expect(send.mock.calls[1][0].compose()).toEqual([7]);
        connectionScope.reset();
        user.setUserInfo({ ...user.info, userId: 7 });
        state.requestBadges();
        expect(send).toHaveBeenCalledTimes(4);
    });

    it('keeps live grants through a fragmented load and clears unseen only on close', () => {
        state.receiveBadge(badge(2, 6));
        state.loadBadges([badge(1), badge(2, 0)]);
        expect(state.badges.map(item => item.code)).toEqual(['TEST_2', 'TEST_1']);
        expect(state.badges[0]).toMatchObject({ rarity: 6, unseen: true });
        state.markSeen();
        expect(state.badges.some(item => item.unseen)).toBe(false);
        roomScope.reset();
        expect(state.isLoaded).toBe(true);
        connectionScope.reset();
        expect(state.badges).toHaveLength(0);
        expect(state.isLoaded).toBe(false);
    });

    it('assembles out of order, replaces duplicates, and never mixes connections', () => {
        const fragments = new BadgeInventoryFragments();
        expect(fragments.accept(1, 2, 1, [badge(2)])).toBeUndefined();
        expect(fragments.accept(1, 2, 1, [badge(3)])).toBeUndefined();
        expect(fragments.accept(2, 2, 0, [badge(4)])).toBeUndefined();
        expect(fragments.accept(2, 2, 1, [badge(5)])?.map(item => item.id)).toEqual([
            4, 5,
        ]);
        expect(fragments.accept(2, 0, 0, [])).toBeUndefined();
        expect(fragments.accept(2, 2, 2, [])).toBeUndefined();
        expect(fragments.accept(2, 1, 0, [])).toEqual([]);
    });

    it('retains a grant when closing the tab clears unseen before the snapshot completes', () => {
        state.receiveBadge(badge(2));
        state.markSeen();
        state.loadBadges([badge(1)]);
        expect(state.badges.map(item => item.id)).toEqual([1, 2]);
        expect(state.badges.some(item => item.unseen)).toBe(false);
    });
});

describe('equipping badges', () => {
    it('recovers an uncertain write by reading server equipment instead of resending it', () => {
        vi.useFakeTimers();
        user.setUserInfo({ ...user.info, userId: 7 });
        state.loadBadges([badge(1)]);
        state.applyEquipped([]);
        const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
        state.toggleSelected();
        vi.advanceTimersByTime(15000);
        expect(state.requestTimedOut).toBe(true);
        expect(state.isSaving).toBe(true);
        expect(state.equipped).toEqual([]);
        state.retryRequest();
        expect(send.mock.calls.map(([packet]) => packet.constructor)).toEqual([
            SetActivatedBadgesComposer,
            GetSelectedBadgesComposer,
        ]);
        expect(state.isSaving).toBe(true);
        state.applyEquipped([equipped(1)]);
        expect(state.isSaving).toBe(false);
        expect(state.requestTimedOut).toBe(false);
        expect(state.selectedIsEquipped).toBe(true);
        vi.advanceTimersByTime(15000);
        expect(state.requestTimedOut).toBe(false);
    });

    it('can retry an unanswered initial list and disposes its deadline on reconnect', () => {
        vi.useFakeTimers();
        user.setUserInfo({ ...user.info, userId: 7 });
        const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
        state.requestBadges();
        vi.advanceTimersByTime(15000);
        expect(state.requestTimedOut).toBe(true);
        state.retryRequest();
        expect(send).toHaveBeenCalledTimes(4);
        state.applyEquipped([]);
        state.loadBadges([badge(1)]);
        vi.advanceTimersByTime(15000);
        expect(state.requestTimedOut).toBe(false);
        state.toggleSelected();
        connectionScope.reset();
        vi.advanceTimersByTime(15000);
        expect(state.requestTimedOut).toBe(false);
        expect(state.isSaving).toBe(false);
    });
    it('waits for confirmation, serializes five slots, and supports rejected changes', () => {
        state.loadBadges([badge(1), badge(2)]);
        state.applyEquipped([equipped(1)]);
        state.select('TEST_2');
        const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
        state.toggleSelected();
        state.toggleSelected();
        expect(send).toHaveBeenCalledOnce();
        expect(send.mock.calls[0][0]).toBeInstanceOf(SetActivatedBadgesComposer);
        expect(send.mock.calls[0][0].compose()).toEqual([
            1,
            'TEST_1',
            2,
            'TEST_2',
            3,
            '',
            4,
            '',
            5,
            '',
        ]);
        expect(state.equipped.map(item => item.code)).toEqual(['TEST_1']);
        expect(state.isSaving).toBe(true);
        state.applyEquipped([equipped(1)]);
        expect(state.isSaving).toBe(false);
        expect(state.canToggle).toBe(true);
        state.toggleSelected();
        state.applyEquipped([equipped(1), equipped(2)]);
        expect(state.selectedIsEquipped).toBe(true);
        expect(state.visibleBadges).toHaveLength(0);
    });

    it('blocks a sixth badge, removes equipped badges, and compacts slots', () => {
        state.loadBadges(Array.from({ length: 6 }, (_, index) => badge(index + 1)));
        state.applyEquipped(
            Array.from({ length: 5 }, (_, index) => equipped(index + 1)),
        );
        const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
        state.select('TEST_6');
        state.toggleSelected();
        expect(send).not.toHaveBeenCalled();
        state.select('TEST_2');
        state.toggleSelected();
        expect(send.mock.calls[0][0].compose()).toEqual([
            1,
            'TEST_1',
            2,
            'TEST_3',
            3,
            'TEST_4',
            4,
            'TEST_5',
            5,
            '',
        ]);
        state.applyEquipped([]);
        expect(state.equipped).toHaveLength(0);
        expect(state.visibleBadges).toHaveLength(6);
    });

    it('accepts authoritative equipment before the list, rejects invalid slots and duplicate codes', () => {
        state.applyEquipped([
            equipped(1, 5),
            equipped(2, 0),
            equipped(3, 6),
            equipped(1, 1),
            equipped(4, 5),
        ]);
        state.loadBadges([badge(1), badge(2)]);
        expect(state.equipped.map(item => item.code)).toEqual(['TEST_1']);
        expect(state.selectedCode).toBe('TEST_2');
        state.select('unowned');
        expect(state.selectedCode).toBe('TEST_2');
        state.reset();
        expect(state.canToggle).toBe(false);
    });
});

describe('badge filters and paging', () => {
    it('filters achievements, localized names/descriptions and optional uncommon tier', () => {
        i18n.merge({
            badge_name_TEST_1: 'Rare explorer',
            badge_desc_TEST_2: 'Find the secret garden',
        });
        state.loadBadges([
            badge(1, 0),
            badge(2, 1),
            badge(3, 2),
            badge(4, 3, 'ACH_TEST4'),
        ]);
        state.setSearchText('GARDEN');
        expect(state.visibleBadges.map(item => item.id)).toEqual([2]);
        state.setSearchText('');
        state.setFilter('achievements');
        expect(state.visibleBadges.map(item => item.id)).toEqual([4]);
        state.setFilter('normal');
        state.setRarityFilter(COMMON_BADGE_RARITIES);
        expect(state.visibleBadges.map(item => item.id)).toEqual([1, 2]);
        config.set({ 'badge_rarity.uncommon': true });
        expect(state.visibleBadges.map(item => item.id)).toEqual([1]);
        expect(state.rarityFilters).toContain(1);
    });

    it('has no extra page at exactly 200 and clamps when equipment shrinks a page', () => {
        state.loadBadges(Array.from({ length: 200 }, (_, index) => badge(index + 1)));
        expect(state.pageCount).toBe(1);
        state.receiveBadge(badge(201));
        expect(state.pageCount).toBe(2);
        state.changePage(1);
        expect(state.pageBadges).toHaveLength(1);
        state.applyEquipped([equipped(201, 1)]);
        expect(state.currentPage).toBe(0);
        expect(state.pageBadges).toHaveLength(200);
        state.setSearchText('no match');
        expect(state.currentPage).toBe(0);
        expect(state.pageBadges).toHaveLength(0);
    });
});
