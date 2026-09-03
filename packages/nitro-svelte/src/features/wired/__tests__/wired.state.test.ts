import { WiredProgramState, WiredSaveResult } from '@nitrodevco/nitro-api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { roomScope } from '#base/lib/Scope';

import { wired } from '../wired.state.svelte';

const sent: { name: string; params: unknown }[] = [];

vi.mock('#base/core/net/socket.svelte', () => ({
    socket: {
        send: (...packets: object[]) => {
            for (const packet of packets) {
                sent.push({
                    name: packet.constructor.name,
                    params: (packet as { params?: unknown }).params,
                });
            }
        },
    },
}));

const MARATHON = JSON.stringify({
    name: 'marathon door',
    nodes: [
        { key: 'enter', type: 'trigger.player_enter_room' },
        { key: 'go', type: 'effect.relocate', config: { targets: '$actor' } },
    ],
    edges: [{ from: 'enter', to: 'go' }],
});

const VOCABULARY = JSON.stringify({
    version: 2,
    nodes: [
        {
            type: 'effect.say',
            kind: 'Effect',
            category: 'Communication',
            cost: 'Trivial',
            costScope: 'PerFiring',
            title: 'Say something',
            titleKey: 'wired.node.effect.say.title',
            description: 'Puts a line in the room.',
            descriptionKey: 'wired.node.effect.say.description',
            ports: ['next'],
            produces: [],
            fields: [
                {
                    name: 'text',
                    kind: 'Text',
                    label: 'What to say',
                    labelKey: 'wired.field.effect.say.text',
                    required: true,
                    max: 100,
                },
                {
                    name: 'audience',
                    kind: 'Choice',
                    label: 'Who hears it',
                    labelKey: 'wired.field.effect.say.audience',
                    required: false,
                    default: 'Room',
                    choices: ['Room', 'Players'],
                },
            ],
        },
    ],
});

beforeEach(() => {
    sent.length = 0;
    roomScope.reset();
});

describe('wired state', () => {
    it('quotes the hash it holds and takes an empty answer as agreement', () => {
        wired.setVocabulary(77, VOCABULARY);

        expect(wired.vocabularyHash).toBe(77);
        expect(wired.nodeType('effect.say')?.fields).toHaveLength(2);

        // the same hash with an empty document is the server saying "you already have it"
        wired.setVocabulary(77, '');

        expect(wired.nodeType('effect.say')).toBeDefined();

        wired.refresh();

        expect(sent.map(packet => packet.name)).toEqual([
            'WiredGetVocabularyComposer',
            'WiredListProgramsComposer',
            'WiredGetVariablesComposer',
        ]);
        expect(sent[0].params).toEqual({ vocabularyHash: 77 });
    });

    it("reads the server's own English and its drawer for every node type", () => {
        wired.setVocabulary(77, VOCABULARY);

        const say = wired.nodeType('effect.say');

        expect(say?.title).toBe('Say something');
        expect(say?.description).toBe('Puts a line in the room.');
        expect(say?.category).toBe('Communication');
        expect(say?.fields[0].label).toBe('What to say');
    });

    it('groups the add menu into the drawers the server named', () => {
        wired.setVocabulary(77, VOCABULARY);

        expect(wired.nodeTypesByCategory(['Effect'])).toEqual([
            {
                category: 'Communication',
                types: [wired.nodeType('effect.say')],
            },
        ]);
    });

    it('refuses a vocabulary document of a shape it cannot read', () => {
        wired.setVocabulary(78, VOCABULARY.replace('"version":2', '"version":1'));

        expect(wired.vocabularyHash).toBe(78);
        expect(wired.vocabulary).toBeUndefined();
    });

    it('opens a program as a step list and saves the version it read', () => {
        wired.setProgram(9, 4, MARATHON, []);

        expect(wired.open?.model?.steps.map(step => step.key)).toEqual(['go']);
        expect(wired.open?.dirty).toBe(false);

        wired.save();

        expect(sent[0].name).toBe('WiredSaveProgramComposer');
        expect(sent[0].params).toMatchObject({ programId: 9, expectedVersion: 4 });
        expect(wired.saveState).toBe('saving');
    });

    it('keeps a refused save dirty and quotes the version the room came back with', () => {
        wired.setProgram(9, 4, MARATHON, []);
        wired.save();
        wired.setSaveResult(9, 5, WiredSaveResult.VersionMismatch, [
            { nodeKey: '', message: 'somebody else saved this' },
        ]);

        expect(wired.saveState).toBe('rejected');
        expect(wired.open?.version).toBe(5);
        expect(wired.open?.dirty).toBe(true);
        expect(wired.refusals).toHaveLength(1);

        wired.setSaveResult(9, 6, WiredSaveResult.Saved, []);

        expect(wired.saveState).toBe('saved');
        expect(wired.open?.dirty).toBe(false);
    });

    it('gives a create its id from the answer, so the next save is an update', () => {
        wired.createProgram('fresh');

        expect(wired.open?.id).toBe(0);
        expect(wired.open?.dirty).toBe(true);

        wired.setSaveResult(31, 1, WiredSaveResult.Saved, []);

        expect(wired.open?.id).toBe(31);
        expect(wired.open?.version).toBe(1);
    });

    it('records somebody else saving, and only when their version is ahead', () => {
        wired.setProgram(9, 4, MARATHON, []);

        wired.setProgramChanged(9, 4, 'someone');

        expect(wired.changedBy).toBeUndefined();

        wired.setProgramChanged(9, 5, 'someone');

        expect(wired.changedBy).toBe('someone');
    });

    it('shows the raw document read-only when it is not a chain', () => {
        const forked = JSON.stringify({
            name: 'forked',
            nodes: [
                { key: 'enter', type: 'trigger.player_enter_room' },
                { key: 'a', type: 'effect.say' },
                { key: 'b', type: 'effect.say' },
            ],
            edges: [
                { from: 'enter', to: 'a' },
                { from: 'enter', to: 'b' },
            ],
        });

        wired.setProgram(9, 1, forked, []);

        expect(wired.open?.model).toBeUndefined();
        expect(wired.open?.projectionRefusal).toContain('forks');
        expect(wired.open?.rawDocument).toBe(forked);

        // a document that cannot be shown cannot be saved back over the author's graph
        wired.save();

        expect(sent).toHaveLength(0);
    });

    it('adds a step with the schema defaults and moves it in its list', () => {
        wired.setVocabulary(1, VOCABULARY);
        wired.createProgram('build');

        const type = wired.nodeType('effect.say');

        expect(type).toBeDefined();

        if (!type) return;

        wired.addStep(type, 'steps');
        wired.addStep(type, 'steps');

        const keys = wired.open?.model?.steps.map(step => step.key) ?? [];

        expect(keys).toHaveLength(2);
        expect(wired.open?.model?.steps[0].config).toEqual({ audience: 'Room' });

        wired.moveStep(keys[1], -1);

        expect(wired.open?.model?.steps.map(step => step.key)).toEqual([
            keys[1],
            keys[0],
        ]);

        wired.removeStep(keys[0]);

        expect(wired.open?.model?.steps.map(step => step.key)).toEqual([keys[1]]);
    });

    it('drops the open program when a list no longer has it', () => {
        wired.setProgram(9, 4, MARATHON, []);

        wired.setPrograms([
            {
                id: 12,
                name: 'other',
                enabled: true,
                version: 1,
                origin: 2,
                nodeCount: 2,
                state: WiredProgramState.Ok,
            },
        ]);

        expect(wired.open).toBeUndefined();
    });

    it('forgets the room on a room change but keeps the vocabulary', () => {
        wired.setVocabulary(5, VOCABULARY);
        wired.setProgram(9, 4, MARATHON, []);

        roomScope.reset();

        expect(wired.open).toBeUndefined();
        expect(wired.programs).toHaveLength(0);
        expect(wired.vocabularyHash).toBe(5);
        expect(wired.nodeType('effect.say')).toBeDefined();
    });
});
