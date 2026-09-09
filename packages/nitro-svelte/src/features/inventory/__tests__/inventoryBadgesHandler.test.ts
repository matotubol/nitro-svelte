import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import { infostand } from '#base/features/room/infostand/infostand.state.svelte';
import { user } from '#base/features/user/api';
import { config } from '#base/runtime/config/config.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { incomingPacketFor } from '#base/runtime/net/packetRegistry';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import type { WireValue } from '#base/runtime/net/wireCodec';
import { connectionScope } from '#base/runtime/session/scopes';
import {
    mountBadgeInfostand,
    mountBadgeInventory,
} from './inventoryBadgesHarness.svelte';
import { badgeGlowColor, badgeRaritySkin } from '#base/theme/skins/badgeRarity';
import { ALL_BADGE_RARITIES, COMMON_BADGE_RARITIES } from '../inventoryBadge';
import { inventoryBadges as state } from '../inventoryBadges.state.svelte';

const callbacks = new Map<
    IncomingPacketConstructor<object>,
    Set<(data: object) => void>
>();
let dispose: () => void;
beforeEach(() => {
    vi.spyOn(socket, 'subscribe').mockImplementation((packet, callback) => {
        const subscribers = callbacks.get(packet) ?? new Set<(data: object) => void>();
        subscribers.add(callback);
        callbacks.set(packet, subscribers);
        return () => {
            subscribers.delete(callback);
            if (subscribers.size === 0) callbacks.delete(packet);
        };
    });
    vi.spyOn(socket, 'send').mockImplementation(() => {
        void socket.phase;
    });
    user.setUserInfo({ ...user.info, userId: 7 });
    dispose = mountBadgeInventory();
    flushSync();
});
afterEach(() => {
    dispose();
    callbacks.clear();
    connectionScope.reset();
    config.set({});
    socket.phase = 'idle';
    vi.restoreAllMocks();
});
const deliver = (header: number, fields: WireValue[]) => {
    const packet = incomingPacketFor(header);
    if (!packet) throw new Error('Missing badge packet ' + header);
    const wrapper = decodePackets(encodePacket(header, fields)).wrappers[0];
    const data = new packet().parse(wrapper);
    for (const callback of callbacks.get(packet) ?? []) callback(data);
};

it('routes real fragmented packets, grants and own equipment while ignoring other players', () => {
    deliver(1091, [2, 1, 1, 2, 'TWO', 3, 6]);
    expect(state.isLoaded).toBe(false);
    deliver(3402, [3, 'NEW', 1, 2]);
    deliver(1968, [8, 1, 1, 'OTHER', 1, 6]);
    expect(state.isEquipmentLoaded).toBe(false);
    deliver(1968, [7, 1, 5, 'TWO', 3, 6]);
    deliver(1091, [2, 0, 1, 1, 'ONE', 5, 0]);
    expect(state.badges.map(badge => badge.code)).toEqual(['NEW', 'ONE', 'TWO']);
    expect(state.visibleBadges.map(badge => badge.code)).toEqual(['NEW', 'ONE']);
    expect(state.equipped).toEqual([
        { slot: 5, code: 'TWO', ownerCount: 3, rarity: 6 },
    ]);
    dispose();
    expect(callbacks.size).toBe(0);
});

it('reissues an unfinished mounted request after reconnect without mixing old fragments', () => {
    expect(socket.send).toHaveBeenCalledTimes(2);
    deliver(1091, [2, 0, 1, 1, 'OLD', 4, 0]);
    socket.phase = 'reconnecting';
    flushSync();
    socket.epoch++;
    connectionScope.reset();
    flushSync();
    user.setUserInfo({ ...user.info, userId: 7 });
    socket.phase = 'ready';
    flushSync();
    expect(socket.send).toHaveBeenCalledTimes(4);
    deliver(1091, [2, 1, 1, 2, 'NEW', 1, 5]);
    expect(state.isLoaded).toBe(false);
    deliver(1091, [2, 0, 0]);
    expect(state.badges.map(badge => badge.code)).toEqual(['NEW']);
});

it.each([false, true])(
    'applies the common owner cutoff to inventory filters and player infostands (uncommon=%s)',
    uncommon => {
        config.set({ 'badge_rarity.uncommon': uncommon });
        const closeInfostand = mountBadgeInfostand();
        flushSync();
        try {
            deliver(1091, [
                1,
                0,
                3,
                1,
                'POPULAR',
                999,
                6,
                2,
                'COMMON',
                0,
                0,
                3,
                'RARE',
                4,
                2,
            ]);
            deliver(1968, [7, 1, 1, 'POPULAR', 999, 6]);
            deliver(1968, [51, 1, 5, 'POPULAR', 999, 6]);
            state.select('POPULAR');
            state.setRarityFilter(6);
            expect(state.effectiveRarityFilter).toBe(6);
            expect(badgeGlowColor(infostand.badges[51][0].rarity, uncommon)).toBe(
                0xcc9200,
            );

            // The server retains the global override but projects zeroes at 1,000 owners.
            deliver(1968, [7, 1, 1, 'POPULAR', 0, 0]);
            deliver(1968, [51, 1, 5, 'POPULAR', 0, 0]);
            expect(state.selectedBadge).toMatchObject({ rarity: 0, ownerCount: 0 });
            expect(state.rarityFilters).toEqual([
                ALL_BADGE_RARITIES,
                COMMON_BADGE_RARITIES,
                2,
            ]);
            expect(state.effectiveRarityFilter).toBe(ALL_BADGE_RARITIES);
            for (const playerId of [7, 51]) {
                const badge = infostand.badges[playerId][0];
                expect(badge).toMatchObject({
                    code: 'POPULAR',
                    rarity: 0,
                    ownerCount: 0,
                });
                expect(badgeRaritySkin(badge.rarity, uncommon).name).toBe('common');
                expect(badgeGlowColor(badge.rarity, uncommon)).toBeUndefined();
            }

            // Below the cutoff, a fresh response restores the code's global tier.
            deliver(1968, [7, 1, 1, 'POPULAR', 999, 6]);
            deliver(1968, [51, 1, 5, 'POPULAR', 999, 6]);
            expect(state.selectedBadge).toMatchObject({ rarity: 6, ownerCount: 999 });
            expect(state.rarityFilters).toContain(6);
            expect(infostand.badges[51][0]).toMatchObject({
                rarity: 6,
                ownerCount: 999,
            });
        } finally {
            closeInfostand();
        }
    },
);

it('moves refreshed list entries into the common filter and accepts common grants', () => {
    deliver(1091, [1, 0, 2, 1, 'POPULAR', 999, 6, 2, 'RARE', 4, 2]);
    deliver(1968, [7, 0]);
    state.setRarityFilter(6);
    expect(state.visibleBadges.map(badge => badge.code)).toEqual(['POPULAR']);

    deliver(1091, [1, 0, 2, 1, 'POPULAR', 0, 0, 2, 'RARE', 4, 2]);
    deliver(3402, [3, 'POPULAR_GRANT', 0, 0]);
    expect(state.rarityFilters).not.toContain(6);
    state.setRarityFilter(COMMON_BADGE_RARITIES);
    expect(state.visibleBadges.map(badge => badge.code)).toEqual([
        'POPULAR_GRANT',
        'POPULAR',
    ]);
    expect(
        state.visibleBadges.every(
            badge => badge.rarity === 0 && badge.ownerCount === 0,
        ),
    ).toBe(true);
});
