import { BinaryReader, BinaryWriter, EvaWireDataWrapper } from '@nitrodevco/nitro-api';
import {
    HabboAchievementNotificationMessage,
    AchievementEventMessage,
    AchievementsEventMessage,
} from '@nitrodevco/nitro-packets';
import { afterEach, expect, it, vi } from 'vitest';
import { socket } from '#base/runtime/net/socket.svelte';
import { achievements } from '../achievements.state.svelte';
import * as notifications from '#base/features/notifications/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import {
    badgePresentation,
    categoryTiles,
    completion,
    groupAchievements,
} from '../achievementModel';

const packet = (writer: BinaryWriter) =>
    new EvaWireDataWrapper(474, new BinaryReader(writer.getBuffer()));
function record(writer: BinaryWriter, id: number, category: string, final = false) {
    writer
        .writeInt(id)
        .writeInt(2)
        .writeString('ACH_Login2', true)
        .writeInt(5)
        .writeInt(8)
        .writeInt(0)
        .writeInt(0)
        .writeInt(6)
        .writeByte(final ? 1 : 0)
        .writeString(category, true)
        .writeString('all', true)
        .writeInt(final ? 2 : 20)
        .writeInt(0)
        .writeShort(1);
}
afterEach(() => {
    achievements.reset();
    socket.phase = 'idle';
    vi.restoreAllMocks();
    vi.useRealTimers();
});
it('reads each record once, groups by its server parent and counts earned levels', () => {
    const writer = new BinaryWriter();
    writer.writeInt(2);
    record(writer, 4, 'identity');
    record(writer, 23, 'pets', true);
    writer.writeString('', true);
    const reader = packet(writer);
    const list = new AchievementsEventMessage().parse(reader);
    expect(reader.bytesAvailable).toBe(false);
    expect([...groupAchievements(list.achievements).keys()]).toEqual([
        'identity',
        'pets',
        'archive',
        'wired_games',
    ]);
    expect(completion(list.achievements)).toEqual({ earned: 3, levels: 22 });
    expect(badgePresentation(list.achievements[0]).code).toBe('ACH_Login1');
    expect(list.achievements[0].current - list.achievements[0].start).toBe(1);
    const single = new BinaryWriter();
    record(single, 4, 'make_friends');
    achievements.load(list.achievements);
    achievements.update(
        new AchievementEventMessage().parse(packet(single)).achievement,
    );
    expect([...groupAchievements(achievements.entries).keys()]).toEqual([
        'make_friends',
        'pets',
        'archive',
        'wired_games',
    ]);
    expect(achievements.entries).toHaveLength(2);
});
it('shows the selected respect level and subsequent progress as each update arrives', () => {
    const writer = new BinaryWriter();
    record(writer, 18, 'social');
    const entry = new AchievementEventMessage().parse(packet(writer)).achievement;
    achievements.load([entry]);
    achievements.pick('social', entry.achievementId);
    const next = { ...entry, level: 3, start: 8, current: 8, target: 15 };
    achievements.update(next);
    expect(achievements.entries[0]).toEqual(next);
    achievements.update({ ...next, current: 9 });
    expect(achievements.entries[0].current).toBe(9);
    expect(achievements.unseen).toEqual([]);
});
it('fills complete rows with Archive last even when a tenth category starts a new row', () => {
    const groups = new Map<string, []>([
        ['identity', []],
        ['wired_games', []],
        ['archive', []],
        ['pets', []],
    ]);
    expect(categoryTiles(groups)).toEqual([
        'identity',
        'pets',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'archive',
    ]);
    for (const code of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) groups.set(code, []);
    const tiles = categoryTiles(groups);
    expect(tiles).toHaveLength(12);
    expect(tiles.slice(0, 9)).toEqual([
        'identity',
        'pets',
        'a',
        'b',
        'c',
        'd',
        'e',
        'f',
        'g',
    ]);
    expect(tiles.at(-1)).toBe('archive');
});
it('reads the level-up wire payload, deduplicates the bubble and opens the awarded family', () => {
    const writer = new BinaryWriter();
    writer
        .writeInt(1)
        .writeInt(2)
        .writeInt(84)
        .writeString('ACH_Login2', true)
        .writeInt(20)
        .writeInt(0)
        .writeInt(0)
        .writeInt(0)
        .writeInt(4)
        .writeString('ACH_Login1', true)
        .writeString('identity', true)
        .writeByte(1)
        .writeInt(23)
        .writeInt(2);
    const reader = new EvaWireDataWrapper(1656, new BinaryReader(writer.getBuffer()));
    const award = new HabboAchievementNotificationMessage().parse(reader);
    expect(reader.bytesAvailable).toBe(false);
    expect(award).toMatchObject({
        achievementId: 4,
        level: 2,
        badgeCode: 'ACH_Login2',
        removedBadgeCode: 'ACH_Login1',
        category: 'identity',
        ownerCount: 23,
        badgeRarityId: 2,
    });
    const show = vi
        .spyOn(notifications, 'showNotification')
        .mockImplementation(() => {});
    achievements.receiveAward(award);
    achievements.receiveAward(award);
    expect(show).toHaveBeenCalledTimes(1);
    expect(windows.isVisible('achievements')).toBe(false);
    show.mock.calls[0][0].onOpen?.();
    expect(windows.isVisible('achievements')).toBe(true);
    expect(achievements.category).toBe('identity');
    expect(achievements.selectedId).toBe(4);
    windows.hide('achievements');
});
it('rejects invalid catalog counts and truncated records', () => {
    const writer = new BinaryWriter();
    writer.writeInt(-1);
    expect(() => new AchievementsEventMessage().parse(packet(writer))).toThrow();
    expect(() => new AchievementEventMessage().parse(packet(writer))).toThrow();
});
it('deduplicates an open request, retries after timeout, and resets between accounts', () => {
    vi.useFakeTimers();
    socket.phase = 'ready';
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    achievements.request();
    achievements.request();
    expect(send).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10000);
    expect(achievements.status).toBe('failed');
    achievements.request();
    achievements.load([]);
    expect(send).toHaveBeenCalledTimes(2);
    achievements.score = 70;
    achievements.reset();
    expect(achievements.score).toBe(0);
    expect(achievements.status).toBe('idle');
});
