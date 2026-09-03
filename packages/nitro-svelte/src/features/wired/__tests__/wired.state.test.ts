import { WiredSaveResult } from '@nitrodevco/nitro-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { roomScope } from '#base/lib/Scope';

import { vocabulary, VOCABULARY_JSON } from '../model/__tests__/vocabularyFixture';
import { wired } from '../wired.state.svelte';

const sent: { name: string; params: Record<string, unknown> }[] = [];

vi.mock('#base/core/net/socket.svelte', () => ({
    socket: {
        send: (...packets: object[]) => {
            for (const packet of packets) {
                sent.push({
                    name: packet.constructor.name,
                    params: ((packet as { params?: Record<string, unknown> }).params ?? {}),
                });
            }
        },
    },
}));

vi.mock('#base/core/user/user.state.svelte', () => ({
    user: { info: { userId: 42 } },
}));

vi.mock('#base/core/windows.state.svelte', () => ({
    windows: {
        isVisible: () => visible,
        setBadge: (_name: string, on: boolean) => {
            badged = on;
        },
        bottomInset: 0,
    },
}));

let visible = true;
let badged = false;

const sentOf = (name: string) => sent.filter(packet => packet.name === name);
const lastSave = () => sentOf('WiredSaveProgramComposer').at(-1)?.params;
const savedDocument = () => JSON.parse(String(lastSave()?.documentJson)) as { nodes: { key: string; type: string; config?: Record<string, unknown> }[]; edges: unknown[] };

const MARATHON = JSON.stringify({
    name: 'marathon door',
    nodes: [
        { key: 'enter', type: 'trigger.player_step_on' },
        { key: 'go', type: 'effect.relocate', config: { targets: '$actor' } },
    ],
    edges: [{ from: 'enter', to: 'go' }],
});

const stepOn = () => vocabulary().nodes.find(node => node.type === 'trigger.player_step_on');
const say = () => vocabulary().nodes.find(node => node.type === 'effect.say');
const relocate = () => vocabulary().nodes.find(node => node.type === 'effect.relocate');

beforeEach(() => {
    vi.useFakeTimers();
    sent.length = 0;
    visible = true;
    badged = false;
    roomScope.reset();
    wired.setVocabulary(77, VOCABULARY_JSON);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('vocabulary', () => {
    it('stamps the hash only for a document it can read, so a refused one is asked for again', () => {
        expect(wired.vocabularyHash).toBe(77);
        expect(wired.nodeType('effect.say')?.fields.map(field => field.name)).toEqual(['speaker', 'text', 'delayMs']);

        wired.setVocabulary(78, '{"version":99}');

        expect(wired.vocabulary).toBeUndefined();
        expect(wired.vocabularyRefused).toBe(true);
        expect(wired.vocabularyHash).toBe(0);

        wired.setVocabulary(77, VOCABULARY_JSON);
        wired.setVocabulary(77, '');

        expect(wired.vocabulary).toBeDefined();
    });
});

describe('programs', () => {
    it('opens the first program when the list lands with nothing on the board, and never when denied', () => {
        wired.setPrograms([{ id: 5, name: 'door', enabled: true, version: 3, origin: 0, nodeCount: 2, state: 0 }], false);

        expect(sentOf('WiredGetProgramComposer').at(-1)?.params).toEqual({ programId: 5 });

        roomScope.reset();
        sent.length = 0;
        wired.setPrograms([{ id: 5, name: 'door', enabled: true, version: 3, origin: 0, nodeCount: 2, state: 0 }], true);

        expect(wired.denied).toBe(true);
        expect(sentOf('WiredGetProgramComposer')).toEqual([]);
    });

    it('reads a program onto the board and drops it when the list no longer has it', () => {
        wired.setProgram(5, 3, MARATHON, []);

        expect(wired.open?.program?.shape.triggers).toEqual(['enter']);
        expect(wired.board?.effects.map(item => item.key)).toEqual(['go']);

        wired.setPrograms([], false);

        expect(wired.open).toBeUndefined();
    });

    it('shows a document the board cannot draw read-only, with the reason', () => {
        wired.setProgram(
            5,
            3,
            JSON.stringify({
                nodes: [{ key: 't', type: 'trigger.signal' }, { key: 'a', type: 'effect.say' }, { key: 'b', type: 'effect.say' }],
                edges: [{ from: 't', to: 'a' }, { from: 't', to: 'b' }],
            }),
            [],
        );

        expect(wired.open?.program).toBeUndefined();
        expect(wired.open?.readOnly?.reason).toContain('forks');
        expect(wired.open?.readOnly?.nodes).toHaveLength(3);
    });

    it('keeps a new program as a provisional tab until its first save names it', () => {
        wired.createProgram();

        expect(wired.dialog).toEqual({ kind: 'program' });
        expect(wired.tabs.map(tab => tab.id)).toEqual([0]);

        wired.rename('lobby music');

        expect(lastSave()?.programId).toBe(0);
        expect(savedDocument()).toMatchObject({ name: 'lobby music' });

        wired.setSaveResult(9, 1, WiredSaveResult.Saved, []);

        expect(wired.open?.id).toBe(9);
        expect(wired.saveState).toBe('clean');
        expect(sentOf('WiredListProgramsComposer')).toHaveLength(1);
    });
});

describe('editing', () => {
    beforeEach(() => {
        wired.setProgram(5, 3, MARATHON, []);
        sent.length = 0;
    });

    it('places a type with nothing to configure and saves at once', () => {
        wired.startAdd({ at: 'trigger' }, 'trigger');

        expect(wired.dialog?.kind).toBe('chooser');

        const type = stepOn();

        if (!type) throw new Error('fixture');

        wired.choose(type);

        expect(wired.dialog).toBeUndefined();
        expect(wired.open?.program?.shape.triggers).toEqual(['enter', 'player_step_on']);
        expect(wired.saveState).toBe('saving');
        expect(savedDocument().edges).toEqual([
            { from: 'enter', fromPort: 'next', to: 'go' },
            { from: 'player_step_on', fromPort: 'next', to: 'go' },
        ]);
    });

    it('places a type that needs configuring, opens its dialog, and saves only on its Save', () => {
        wired.startAdd({ at: 'chain' }, 'effect');

        const type = say();

        if (!type) throw new Error('fixture');

        wired.choose(type);

        expect(wired.dialog).toEqual({ kind: 'node', key: 'say', isNew: true });
        expect(wired.node('say')?.config).toEqual({ speaker: '$actor', delayMs: 0 });
        expect(lastSave()).toBeUndefined();

        wired.closeDialog();

        expect(wired.node('say')).toBeUndefined();
        expect(lastSave()).toBeUndefined();

        wired.startAdd({ at: 'chain' }, 'effect');
        wired.choose(type);
        wired.saveNode('say', { speaker: '$actor', text: 'hello', delayMs: 500 }, false);

        expect(wired.dialog).toBeUndefined();
        expect(savedDocument().nodes.find(node => node.key === 'say')?.config).toEqual({ speaker: '$actor', text: 'hello', delayMs: 500 });
        expect(wired.problemsAt('say')).toEqual([]);
    });

    it('removes and reorders through the same save path', () => {
        wired.startAdd({ at: 'chain' }, 'effect');

        const type = relocate();

        if (!type) throw new Error('fixture');

        wired.choose(type);
        wired.setSaveResult(5, 4, WiredSaveResult.Saved, []);
        vi.advanceTimersByTime(1100);

        wired.move('relocate', -1);

        expect(wired.open?.program?.shape.chain.map(item => item.key)).toEqual(['relocate', 'go']);

        wired.setSaveResult(5, 5, WiredSaveResult.Saved, []);
        vi.advanceTimersByTime(1100);
        wired.remove('go');

        expect(wired.open?.program?.nodes.map(node => node.key)).toEqual(['enter', 'relocate']);
        expect(savedDocument().nodes.map(node => node.key)).toEqual(['enter', 'relocate']);
    });
});

describe('the save machine', () => {
    beforeEach(() => {
        wired.setProgram(5, 3, MARATHON, []);
        sent.length = 0;
    });

    it('coalesces edits inside the room\'s one-second cap and never drops one', () => {
        wired.rename('one');

        expect(wired.saveState).toBe('saving');
        expect(sentOf('WiredSaveProgramComposer')).toHaveLength(1);

        wired.rename('two');

        expect(wired.saveState).toBe('queued');
        expect(sentOf('WiredSaveProgramComposer')).toHaveLength(1);

        wired.setSaveResult(5, 4, WiredSaveResult.Saved, []);

        // the queued edit waits out the cap, then goes with the latest draft
        expect(wired.saveState).toBe('queued');
        expect(wired.open?.dirty).toBe(true);

        vi.advanceTimersByTime(1000);

        expect(sentOf('WiredSaveProgramComposer')).toHaveLength(2);
        expect(lastSave()?.expectedVersion).toBe(4);
        expect(savedDocument()).toMatchObject({ name: 'two' });

        wired.setSaveResult(5, 5, WiredSaveResult.Saved, []);

        expect(wired.saveState).toBe('clean');
        expect(wired.open?.dirty).toBe(false);
    });

    it('waits out TooSoon rather than losing the save', () => {
        wired.rename('one');
        wired.setSaveResult(5, 3, WiredSaveResult.TooSoon, []);

        expect(wired.saveState).toBe('queued');

        vi.advanceTimersByTime(1000);

        expect(sentOf('WiredSaveProgramComposer')).toHaveLength(2);
    });

    it('pins refusals to their tiles and keeps the draft', () => {
        wired.rename('one');
        wired.setSaveResult(5, 3, WiredSaveResult.Refused, [{ nodeKey: 'go', message: 'targets: no such binding' }]);

        expect(wired.saveState).toBe('refused');
        expect(wired.problemsAt('go')).toEqual(['targets: no such binding']);
        expect(wired.open?.program?.name).toBe('one');
        expect(wired.open?.dirty).toBe(true);
    });

    it('shows a conflict by name and lets the author keep theirs or take the other', () => {
        wired.rename('mine');
        wired.setProgramChanged(5, 7, 99, 'Somebody');

        expect(wired.changedBy).toEqual({ name: 'Somebody', version: 7 });

        wired.setSaveResult(5, 7, WiredSaveResult.VersionMismatch, []);

        expect(wired.saveState).toBe('conflict');

        vi.advanceTimersByTime(1000);
        wired.keepMine();

        expect(lastSave()?.expectedVersion).toBe(7);

        wired.setSaveResult(5, 8, WiredSaveResult.Saved, []);
        wired.setProgramChanged(5, 9, 99, 'Somebody');

        // nothing of ours to lose: the board follows the room
        expect(sentOf('WiredGetProgramComposer').at(-1)?.params).toEqual({ programId: 5 });
    });

    it('ignores its own save announced back, and badges the toolbar when the band is shut', () => {
        wired.setProgramChanged(5, 9, 42, 'Me');

        expect(wired.changedBy).toBeUndefined();
        expect(sentOf('WiredGetProgramComposer')).toEqual([]);

        visible = false;
        wired.setProgramChanged(6, 2, 99, 'Somebody');

        expect(badged).toBe(true);

        wired.refresh();

        expect(badged).toBe(false);
    });

    it('goes read-only on a denial', () => {
        wired.rename('one');
        wired.setSaveResult(5, 3, WiredSaveResult.Denied, []);

        expect(wired.saveState).toBe('denied');
        expect(wired.denied).toBe(true);
    });
});
