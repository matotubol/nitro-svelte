import {
    RoomObjectCategoryEnum,
    WiredSaveResult,
    WiredSubjectKind,
    WiredValueType,
    WiredVariableScope,
} from '@nitrodevco/nitro-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { roomScope } from '#base/runtime/session/scopes';

import { vocabulary, VOCABULARY_JSON } from '../model/__tests__/vocabularyFixture';
import { wired } from '../wired.state.svelte';

const sent: { name: string; params: Record<string, unknown> }[] = [];

vi.mock('#base/runtime/net/socket.svelte', () => ({
    socket: {
        send: (...packets: object[]) => {
            for (const packet of packets) {
                sent.push({
                    name: packet.constructor.name,
                    params:
                        (packet as { params?: Record<string, unknown> }).params ?? {},
                });
            }
        },
    },
}));

vi.mock('#base/features/user/user.state.svelte', () => ({
    user: { info: { userId: 42 } },
}));

vi.mock('#base/runtime/windows/windows.state.svelte', () => ({
    windows: {
        isVisible: () => visible,
        setBadge: (_name: string, on: boolean) => {
            badged = on;
        },
        bringToFront: () => undefined,
    },
}));

let visible = true;
let badged = false;

const sentOf = (name: string) => sent.filter(packet => packet.name === name);
const lastSave = () => sentOf('WiredSaveProgramComposer').at(-1)?.params;
const savedDocument = () =>
    JSON.parse(String(lastSave()?.documentJson)) as {
        nodes: { key: string; type: string; config?: Record<string, unknown> }[];
        edges: unknown[];
    };

const MARATHON = JSON.stringify({
    name: 'marathon door',
    nodes: [
        { key: 'enter', type: 'trigger.player_step_on' },
        {
            key: 'go',
            type: 'effect.teleport_player',
            config: { to: { tiles: [{ x: 1, y: 1 }] } },
        },
    ],
    edges: [{ from: 'enter', to: 'go' }],
});

const typeOf = (type: string) => {
    const nodeType = vocabulary().nodes.find(node => node.type === type);

    if (!nodeType) throw new Error('fixture');

    return nodeType;
};

const nodeDialogs = () => wired.dialogs.filter(dialog => dialog.kind === 'node');
const nodeDialog = (key: string) => {
    const dialog = wired.dialogs.find(
        candidate => candidate.kind === 'node' && candidate.key === key,
    );

    if (dialog?.kind !== 'node') throw new Error(`no dialog for ${key}`);

    return dialog;
};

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
        expect(wired.nodeType('effect.say')?.fields.map(field => field.name)).toEqual([
            'speaker',
            'text',
            'delayMs',
        ]);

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
    it('opens the first program when the list lands with nothing on the script, and never when denied', () => {
        wired.setPrograms(
            [
                {
                    id: 5,
                    name: 'door',
                    enabled: true,
                    version: 3,
                    origin: 0,
                    nodeCount: 2,
                    state: 0,
                },
            ],
            false,
        );

        expect(sentOf('WiredGetProgramComposer').at(-1)?.params).toEqual({
            programId: 5,
        });

        roomScope.reset();
        sent.length = 0;
        wired.setPrograms(
            [
                {
                    id: 5,
                    name: 'door',
                    enabled: true,
                    version: 3,
                    origin: 0,
                    nodeCount: 2,
                    state: 0,
                },
            ],
            true,
        );

        expect(wired.denied).toBe(true);
        expect(sentOf('WiredGetProgramComposer')).toEqual([]);
    });

    it('reads a program onto the script and drops it when the list no longer has it', () => {
        wired.setProgram(5, 3, MARATHON, []);

        expect(wired.open?.program?.shape.triggers).toEqual(['enter']);
        expect(wired.open?.program?.shape.chain.map(item => item.key)).toEqual(['go']);

        wired.setPrograms([], false);

        expect(wired.open).toBeUndefined();
    });

    it('shows a document the script cannot draw read-only, with the reason', () => {
        wired.setProgram(
            5,
            3,
            JSON.stringify({
                nodes: [
                    { key: 't', type: 'trigger.signal' },
                    { key: 'a', type: 'effect.say' },
                    { key: 'b', type: 'effect.say' },
                ],
                edges: [
                    { from: 't', to: 'a' },
                    { from: 't', to: 'b' },
                ],
            }),
            [],
        );

        expect(wired.open?.program).toBeUndefined();
        expect(wired.open?.readOnly?.reason).toContain('forks');
        expect(wired.open?.readOnly?.nodes).toHaveLength(3);
    });

    it('keeps a new program as a provisional tab until its first save names it', () => {
        wired.createProgram();

        expect(wired.dialogs.map(dialog => dialog.kind)).toEqual(['program']);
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

        expect(wired.dialogs.map(dialog => dialog.kind)).toEqual(['chooser']);

        wired.choose(typeOf('trigger.player_step_on'));

        expect(wired.dialogs).toEqual([]);
        expect(wired.open?.program?.shape.triggers).toEqual([
            'enter',
            'player_step_on',
        ]);
        expect(wired.saveState).toBe('saving');
        expect(savedDocument().edges).toEqual([
            { from: 'enter', fromPort: 'next', to: 'go' },
            { from: 'player_step_on', fromPort: 'next', to: 'go' },
        ]);
    });

    it('places a type that needs configuring, opens its dialog, and saves only on its Save', () => {
        wired.startAdd({ at: 'end' }, 'effect');
        wired.choose(typeOf('effect.say'));

        const dialog = nodeDialog('say');

        expect(dialog.isNew).toBe(true);
        expect(dialog.draft.config).toEqual({
            speaker: { binding: '$actor' },
            delayMs: 0,
        });
        expect(wired.node('say')?.config).toEqual({
            speaker: { binding: '$actor' },
            delayMs: 0,
        });
        expect(lastSave()).toBeUndefined();

        wired.closeDialog(dialog.instance);

        expect(wired.node('say')).toBeUndefined();
        expect(lastSave()).toBeUndefined();

        wired.startAdd({ at: 'end' }, 'effect');
        wired.choose(typeOf('effect.say'));

        const again = nodeDialog('say');

        // a spelling the schema does not name is dropped on the way out
        wired.setDraft(
            again.instance,
            { speaker: '$actor', text: 'hello', delayMs: 500, tile: { x: 1, y: 1 } },
            false,
        );
        wired.saveDialog(again.instance);

        expect(wired.dialogs).toEqual([]);
        expect(savedDocument().nodes.find(node => node.key === 'say')?.config).toEqual({
            speaker: '$actor',
            text: 'hello',
            delayMs: 500,
        });
        expect(wired.problemsAt('say')).toEqual([]);
    });

    it('opens one dialog per block and brings an open one forward rather than doubling it', () => {
        wired.openNodeDialog('go');
        wired.openNodeDialog('enter');
        wired.openNodeDialog('go');

        expect(
            nodeDialogs().map(dialog => dialog.kind === 'node' && dialog.key),
        ).toEqual(['go', 'enter']);
        expect(wired.isEditing('go')).toBe(true);

        wired.remove('go');

        expect(
            nodeDialogs().map(dialog => dialog.kind === 'node' && dialog.key),
        ).toEqual(['enter']);
    });

    it('arms the first pick field when a dialog opens, and the room lights what the draft holds (D-E40)', () => {
        wired.openNodeDialog('go');

        const go = nodeDialog('go');

        expect(wired.armed).toEqual({ instance: go.instance, field: 'to' });
        expect(go.armedField).toBe('to');
        expect(wired.pickPlan).toEqual({
            fields: [
                {
                    id: 'to',
                    forms: ['furni', 'tile'],
                    furni: [],
                    tiles: [{ x: 1, y: 1 }],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });

        // a click on a tile toggles it in the armed field's draft, in place; a second click takes it out
        wired.pickClicked('to', { form: 'tile', tile: { x: 2, y: 2 } });

        expect(nodeDialog('go').draft.config.to).toEqual({
            tiles: [
                { x: 1, y: 1 },
                { x: 2, y: 2 },
            ],
        });

        wired.pickClicked('to', { form: 'tile', tile: { x: 1, y: 1 } });

        expect(nodeDialog('go').draft.config.to).toEqual({ tiles: [{ x: 2, y: 2 }] });
        expect(wired.pickPlan?.fields[0].tiles).toEqual([{ x: 2, y: 2 }]);

        // a furni click decides the form: the destination is now the piece, and its snapshot rides along
        wired.pickClicked('to', {
            form: 'furni',
            pick: {
                furniId: 9,
                x: 4,
                y: 4,
                z: 0,
                rotation: 2,
                state: 1,
                definitionId: 77,
                category: RoomObjectCategoryEnum.Floor,
            },
        });

        expect(nodeDialog('go').draft.config.to).toEqual({
            furni: [
                {
                    furniId: 9,
                    x: 4,
                    y: 4,
                    z: 0,
                    rotation: 2,
                    definitionId: 77,
                    state: 1,
                },
            ],
        });
        expect(wired.pickPlan?.fields[0].furni).toEqual([{ furniId: 9 }]);

        // Escape gives the room back; the dialog stays and comes back armed on its last field when clicked into
        wired.disarm();

        expect(wired.armed).toBeUndefined();
        expect(wired.pickPlan).toBeUndefined();

        wired.focusDialog(go.instance);

        expect(wired.armed).toEqual({ instance: go.instance, field: 'to' });

        wired.saveDialog(go.instance);

        expect(wired.armed).toBeUndefined();
        expect(
            savedDocument().nodes.find(node => node.key === 'go')?.config,
        ).toMatchObject({ to: { furni: [{ furniId: 9 }] } });
    });

    it('lights every pick field of the dialog and answers for the one armed; a dialog that closes disarms', () => {
        wired.startAdd({ at: 'end' }, 'effect');
        wired.choose(typeOf('effect.move_furni'));

        const dialog = nodeDialog('move_furni');

        expect(wired.armed).toEqual({ instance: dialog.instance, field: 'furni' });

        wired.pickClicked('furni', {
            form: 'furni',
            pick: {
                furniId: 3,
                x: 1,
                y: 1,
                z: 0,
                rotation: 0,
                state: 0,
                definitionId: 5,
                category: RoomObjectCategoryEnum.Floor,
            },
        });
        wired.arm(dialog.instance, 'to');
        wired.pickClicked('to', { form: 'tile', tile: { x: 6, y: 6 } });

        expect(wired.pickPlan).toEqual({
            fields: [
                {
                    id: 'furni',
                    forms: ['furni'],
                    furni: [{ furniId: 3 }],
                    tiles: [],
                    definition: undefined,
                },
                {
                    id: 'to',
                    forms: ['furni', 'tile'],
                    furni: [],
                    tiles: [{ x: 6, y: 6 }],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });
        expect(nodeDialog('move_furni').armedField).toBe('to');

        // a click the room cannot take for this field reaches nobody; the draft is untouched
        wired.pickClicked('furni', { form: 'tile', tile: { x: 0, y: 0 } });

        expect(nodeDialog('move_furni').draft.config.furni).toEqual({
            furni: [
                {
                    furniId: 3,
                    x: 1,
                    y: 1,
                    z: 0,
                    rotation: 0,
                    definitionId: 5,
                    state: 0,
                },
            ],
        });

        wired.closeDialog(dialog.instance);

        expect(wired.armed).toBeUndefined();
        expect(wired.node('move_furni')).toBeUndefined();
    });

    it('the roles panel arms its piece, and the next furni clicked is the one it is about', () => {
        wired.armRoles();

        const panel = wired.dialogs.find(dialog => dialog.kind === 'furni');

        expect(panel).toBeDefined();
        expect(wired.pickPlan).toEqual({
            fields: [
                {
                    id: 'piece',
                    forms: ['furni'],
                    furni: [],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'piece',
        });

        wired.pickClicked('piece', {
            form: 'furni',
            pick: {
                furniId: 9,
                x: 1,
                y: 1,
                z: 0,
                rotation: 0,
                state: 0,
                definitionId: 38,
                category: RoomObjectCategoryEnum.Floor,
            },
        });

        const after = wired.dialogs.find(dialog => dialog.kind === 'furni');

        expect(after?.kind === 'furni' ? after.piece : undefined).toEqual({
            furniId: 9,
            definitionId: 38,
            category: RoomObjectCategoryEnum.Floor,
        });
        expect(wired.pickPlan?.fields[0].furni).toEqual([{ furniId: 9 }]);
    });

    it('removes and reorders through the same save path', () => {
        wired.startAdd({ at: 'end' }, 'effect');
        wired.choose(typeOf('effect.emit_signal'));

        const signal = nodeDialog('emit_signal');

        wired.setDraft(signal.instance, { name: 'lap' }, false);
        wired.saveDialog(signal.instance);
        wired.setSaveResult(5, 4, WiredSaveResult.Saved, []);
        vi.advanceTimersByTime(1100);

        wired.move('emit_signal', -1);

        expect(wired.open?.program?.shape.chain.map(item => item.key)).toEqual([
            'emit_signal',
            'go',
        ]);

        wired.setSaveResult(5, 5, WiredSaveResult.Saved, []);
        vi.advanceTimersByTime(1100);
        wired.remove('go');

        expect(wired.open?.program?.nodes.map(node => node.key)).toEqual([
            'enter',
            'emit_signal',
        ]);
        expect(savedDocument().nodes.map(node => node.key)).toEqual([
            'enter',
            'emit_signal',
        ]);
    });
});

describe('roles', () => {
    const roleRow = {
        name: 'role',
        displayName: 'Role',
        scope: WiredVariableScope.Entity,
        valueType: WiredValueType.Text,
        persistent: true,
        defaultJson: '',
        valueJson: undefined,
    };

    it('defines the role variable the first time and only writes the piece after that', () => {
        wired.setVariables([], []);
        wired.assignRole(9, 'white');

        expect(
            sentOf('WiredDefineVariableComposer').map(packet => packet.params),
        ).toEqual([
            {
                name: 'role',
                displayName: 'Role',
                scope: WiredVariableScope.Entity,
                valueType: WiredValueType.Text,
                persistent: true,
                defaultJson: '',
            },
        ]);
        expect(sentOf('WiredSetVariableComposer').at(-1)?.params).toEqual({
            name: 'role',
            subjectKind: WiredSubjectKind.Furni,
            subjectId: 9,
            valueJson: '"white"',
        });

        wired.setVariables(
            [roleRow],
            [{ name: 'role', furniId: 9, valueJson: '"white"' }],
        );
        wired.assignRole(10, 'black');

        expect(sentOf('WiredDefineVariableComposer')).toHaveLength(1);
        expect(sentOf('WiredSetVariableComposer').at(-1)?.params).toEqual({
            name: 'role',
            subjectKind: WiredSubjectKind.Furni,
            subjectId: 10,
            valueJson: '"black"',
        });
        expect(wired.entityVariables.map(row => row.name)).toEqual(['role']);
        expect(wired.piecesWithValues).toEqual([9]);
        expect(wired.furniValue(9, 'role')).toBe('"white"');
        expect(wired.furniValue(10, 'role')).toBeUndefined();
    });

    it('opens one roles panel, brings it forward, and points it at the piece under the hand', () => {
        wired.openRolesDialog();
        wired.openRolesDialog();

        const panels = wired.dialogs.filter(dialog => dialog.kind === 'furni');

        expect(panels).toHaveLength(1);

        wired.inspect({
            furniId: 9,
            definitionId: 38,
            category: RoomObjectCategoryEnum.Floor,
        });
        // no stage in this test, so an object cannot be named and the piece stays
        wired.inspectObject(11, RoomObjectCategoryEnum.Floor);

        const panel = wired.dialogs.find(dialog => dialog.kind === 'furni');

        expect(panel?.kind === 'furni' ? panel.piece : undefined).toEqual({
            furniId: 9,
            definitionId: 38,
            category: RoomObjectCategoryEnum.Floor,
        });

        wired.closeDialog(panel?.instance ?? '');

        expect(wired.dialogs).toEqual([]);
    });
});

describe('the window', () => {
    it('takes its share of the screen until the author sizes it, and never leaves the screen', () => {
        expect(wired.windowSizeFor(1600, 900)).toEqual({ width: 736, height: 630 });

        wired.setWindowSize(500, 400);

        expect(wired.windowSizeFor(1600, 900)).toEqual({ width: 500, height: 400 });
        expect(wired.windowSizeFor(400, 300)).toEqual({ width: 376, height: 260 });
    });
});

describe('the save machine', () => {
    beforeEach(() => {
        wired.setProgram(5, 3, MARATHON, []);
        sent.length = 0;
    });

    it("coalesces edits inside the room's one-second cap and never drops one", () => {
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

    it('pins refusals to their blocks and keeps the draft', () => {
        wired.rename('one');
        wired.setSaveResult(5, 3, WiredSaveResult.Refused, [
            { nodeKey: 'go', message: 'targets: no such binding' },
        ]);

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

        // nothing of ours to lose: the script follows the room
        expect(sentOf('WiredGetProgramComposer').at(-1)?.params).toEqual({
            programId: 5,
        });
    });

    it('ignores its own save announced back, and badges the toolbar when the window is shut', () => {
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
