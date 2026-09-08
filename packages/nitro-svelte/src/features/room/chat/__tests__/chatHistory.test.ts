import { AvatarGenderType, RoomObjectUserType } from '@nitrodevco/nitro-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roomScope, connectionScope } from '#base/runtime/session/scopes';
import { chat, type ChatEntry } from '../chat.state.svelte';
import { chatHistoryTimestamp } from '../chatHistory';

const entry: Omit<ChatEntry, 'id'> = {
    objectId: 1,
    name: 'Frank',
    figure: '',
    gender: AvatarGenderType.Male,
    userType: RoomObjectUserType.User,
    text: 'hello',
    styleId: 0,
    kind: 'talk',
    location: undefined,
};
beforeEach(() => connectionScope.reset());
afterEach(() => {
    vi.useRealTimers();
    connectionScope.reset();
});
describe('chat history', () => {
    it('inserts late room metadata before this visit’s messages without moving older history', () => {
        chat.enterHistoryRoom(1, 'First room');
        chat.addEntry(entry);
        const earlierVisit = [...chat.historyEntries];
        roomScope.reset();
        chat.addEntry({ ...entry, text: 'Arrived before the room details' });
        chat.enterHistoryRoom(2, 'Second room');
        chat.enterHistoryRoom(2, 'Second room');
        expect(chat.historyEntries.slice(0, 2)).toEqual(earlierVisit);
        expect(chat.historyEntries.slice(2)).toMatchObject([
            { type: 'room', roomId: 2, name: 'Second room' },
            { type: 'message', entry: { text: 'Arrived before the room details' } },
        ]);
    });
    it('retains a bounded transcript independently of live bubble recycling', () => {
        for (let index = 0; index < 1005; index++)
            chat.addEntry({ ...entry, text: String(index) });
        expect(chat.entries).toHaveLength(64);
        expect(chat.historyEntries).toHaveLength(1000);
        expect(chat.historyEntries[0]).toMatchObject({
            type: 'message',
            entry: { text: '5' },
        });
        expect(chat.historyEntries.at(-1)).toMatchObject({
            entry: chat.entries.at(-1),
        });
        expect(new Set(chat.historyEntries.map(line => line.id)).size).toBe(1000);
    });
    it('keeps timestamped room boundaries across visits and clears history on disconnect', () => {
        vi.useFakeTimers();
        const arrival = new Date(2026, 8, 7, 9, 3, 5).getTime();
        vi.setSystemTime(arrival);
        chat.enterHistoryRoom(1, 'Welcome Lounge');
        chat.enterHistoryRoom(1, 'Welcome Lounge');
        chat.addEntry({ ...entry, kind: 'whisper' });
        chat.toggleHistory();
        chat.closeHistory();
        expect(chat.historyEntries).toHaveLength(2);
        roomScope.reset();
        expect(chat.historyOpen).toBe(false);
        expect(chat.entries).toEqual([]);
        expect(chat.historyEntries).toHaveLength(2);
        vi.setSystemTime(arrival + 60_000);
        chat.enterHistoryRoom(2, 'The Rooftop');
        expect(chat.historyEntries).toMatchObject([
            { type: 'room', roomId: 1, name: 'Welcome Lounge', timestamp: arrival },
            { type: 'message', timestamp: arrival, entry: { kind: 'whisper' } },
            {
                type: 'room',
                roomId: 2,
                name: 'The Rooftop',
                timestamp: arrival + 60_000,
            },
        ]);
        expect(chatHistoryTimestamp(arrival)).toBe('09:03:05');
        connectionScope.reset();
        expect(chat.historyEntries).toEqual([]);
    });
});
