import type {
    AvatarGenderType,
    IRoomChatSettings,
    RoomObjectUserType,
} from '@nitrodevco/nitro-api';
import {
    CancelTypingComposer,
    ChatComposer,
    ShoutComposer,
    StartTypingComposer,
    WhisperComposer,
} from '@nitrodevco/nitro-packets';

import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';

import { DEFAULT_CHAT_STYLE } from './chatStyles';

export type ChatKind = 'talk' | 'shout' | 'whisper' | 'respect' | 'mute';

/** A frozen 3-field snapshot on purpose, not IVector3D: that one is mutable and the
 *  speaker's own vector keeps moving as they walk. */
export type ChatLocation = { x: number; y: number; z: number };

export type ChatEntry = {
    /** Monotonic per-session id; the bubble layer keys and de-dupes on it. */
    id: number;
    objectId: number;
    /* Copied off roomUnits when the line lands, not looked up when the bubble draws, so
       a line survives its speaker walking out of the room. */
    name: string;
    figure: string;
    gender: AvatarGenderType;
    userType: RoomObjectUserType;
    text: string;
    styleId: number;
    kind: ChatKind;
    /**
     * A tile, not a screen x, so the bubble re-projects itself every frame and survives
     * panning and zooming. Undefined when the speaker had no room object.
     */
    location: ChatLocation | undefined;
};

/** Enough to outlive everything on screen without a busy room growing the array. */
const MAX_ENTRIES = 64;
/** ChatHistoryBuffer caps the transcript independently of live bubbles. */
const MAX_HISTORY_ENTRIES = 1000;
export type ChatHistoryEntry =
    | { id: number; timestamp: number; type: 'message'; entry: ChatEntry }
    | { id: number; timestamp: number; type: 'room'; roomId: number; name: string };

let nextEntryId = 0;

/*
 * Live bubbles and history visibility are room-scoped. The bounded transcript and
 * preferences are connection-scoped; history renders snapshots without room handles.
 */
export class ChatState {
    whisperRequest: { name: string } | undefined = $state.raw(undefined);

    beginWhisper(name: string): void {
        if (name.length) this.whisperRequest = { name };
    }

    /** Raw + replaced wholesale: the bubble layer diffs it by id, never by identity. */
    entries: readonly ChatEntry[] = $state.raw([]);
    historyEntries: readonly ChatHistoryEntry[] = $state.raw([]);
    historyOpen = $state(false);
    private historyRoomId: number | undefined;
    private historyVisitStartId = 0;

    enterHistoryRoom(roomId: number, name: string): void {
        if (this.historyRoomId === roomId) return;
        this.historyRoomId = roomId;
        const firstMessage = this.historyEntries.findIndex(
            item => item.id >= this.historyVisitStartId,
        );
        const insertion = firstMessage < 0 ? this.historyEntries.length : firstMessage;
        const heading: ChatHistoryEntry = {
            id: ++nextEntryId,
            timestamp: this.historyEntries[insertion]?.timestamp ?? Date.now(),
            type: 'room',
            roomId,
            name,
        };
        this.historyEntries = [
            ...this.historyEntries.slice(0, insertion),
            heading,
            ...this.historyEntries.slice(insertion),
        ].slice(-MAX_HISTORY_ENTRIES);
    }

    private appendHistory(entry: ChatHistoryEntry): void {
        this.historyEntries = [
            ...this.historyEntries.slice(-(MAX_HISTORY_ENTRIES - 1)),
            entry,
        ];
    }

    toggleHistory(): void {
        this.historyOpen = !this.historyOpen;
    }

    closeHistory(): void {
        this.historyOpen = false;
    }

    roomSettings: Readonly<Record<number, IRoomChatSettings>> = $state.raw({});

    setRoomSettings(roomId: number, settings: IRoomChatSettings): void {
        this.roomSettings = { ...this.roomSettings, [roomId]: settings };
    }

    styleId = $state(DEFAULT_CHAT_STYLE.id);
    fontScale = $state(1);

    constructor() {
        roomScope.onReset(() => this.resetRoom());
        connectionScope.onReset(() => this.resetPreferences());
    }

    // ---- actions (the only place chat composers are sent) ----

    say(text: string): void {
        if (!text.length) return;

        socket.send(new ChatComposer({ text, styleId: this.styleId }));
    }

    shout(text: string): void {
        if (!text.length) return;

        socket.send(new ShoutComposer({ text, styleId: this.styleId }));
    }

    whisper(recipientName: string, text: string): void {
        if (!recipientName.length || !text.length) return;

        socket.send(
            new WhisperComposer({ recipientName, text, styleId: this.styleId }),
        );
    }

    /** Drives the "X is typing" indicator other clients in the room show. */
    setTyping(isTyping: boolean): void {
        socket.send(
            isTyping ? new StartTypingComposer({}) : new CancelTypingComposer({}),
        );
    }

    setStyleId(styleId: number): void {
        this.styleId = styleId;
    }

    setFontScale(scale: number): void {
        this.fontScale = scale;
    }

    // ---- writes from the packet bridge ----

    addEntry(entry: Omit<ChatEntry, 'id'>): void {
        const received = { ...entry, id: ++nextEntryId };
        const next = [...this.entries, received];
        this.appendHistory({
            id: received.id,
            timestamp: Date.now(),
            type: 'message',
            entry: received,
        });

        this.entries = next.length > MAX_ENTRIES ? next.slice(-MAX_ENTRIES) : next;
    }

    resetRoom(): void {
        this.historyVisitStartId = nextEntryId + 1;
        this.whisperRequest = undefined;
        this.entries = [];
        this.historyRoomId = undefined;
        this.historyOpen = false;
    }

    resetPreferences(): void {
        this.historyVisitStartId = nextEntryId + 1;
        this.historyEntries = [];
        this.historyRoomId = undefined;
        this.historyOpen = false;
        this.roomSettings = {};
        this.styleId = DEFAULT_CHAT_STYLE.id;
        this.fontScale = 1;
    }
}

export const chat = new ChatState();
