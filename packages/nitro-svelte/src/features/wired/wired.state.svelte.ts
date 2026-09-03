import { WiredSaveResult } from '@nitrodevco/nitro-api';
import type {
    WiredProgramOrigin,
    WiredProgramState,
    WiredSubjectKind,
    WiredValueType,
    WiredVariableScope,
} from '@nitrodevco/nitro-api';
import {
    WiredDefineVariableComposer,
    WiredDeleteProgramComposer,
    WiredDeleteVariableComposer,
    WiredGetProgramComposer,
    WiredGetStatusComposer,
    WiredGetVariablesComposer,
    WiredGetVocabularyComposer,
    WiredListProgramsComposer,
    WiredSaveProgramComposer,
    WiredSetProgramEnabledComposer,
    WiredSetVariableComposer,
} from '@nitrodevco/nitro-packets';

import { socket } from '#base/core/net/socket.svelte';
import { room } from '#base/core/room/room.state.svelte';
import type { RoomPickMode, RoomPickResult } from '#base/core/room/roomPick.state.svelte';
import { roomPick } from '#base/core/room/roomPick.state.svelte';
import { user } from '#base/core/user/user.state.svelte';
import { windows } from '#base/core/windows.state.svelte';
import { connectionScope, roomScope } from '#base/lib/Scope';
import { readTabValue, writeTabValue } from '#base/lib/tabStorage';
import { TimerBag } from '#base/lib/TimerBag';

import type { WiredNode } from './model/wiredDocument';
import { parseDocument, serializeDocument } from './model/wiredDocument';
import type { WiredFamily } from './model/wiredFamily';
import type { WiredPlacement } from './model/wiredGraph';
import {
    addNode,
    freshKey,
    moveNode,
    removeNode,
    renameProgram,
    setConfig,
    setOverride,
} from './model/wiredGraph';
import type { WiredBoard, WiredProgram, WiredTypeInfo } from './model/wiredLayout';
import { boardOf, emptyProgram, readProgram, typeInfoOf, writeDocument } from './model/wiredLayout';
import type { WiredProblem } from './model/wiredValidation';
import { problemsOf } from './model/wiredValidation';
import type { WiredFieldKind, WiredNodeType, WiredVocabulary } from './model/wiredVocabulary';
import { defaultConfig, needsConfiguring, parseVocabulary } from './model/wiredVocabulary';

/** One row of the room's program list. */
export type WiredProgramRow = {
    readonly id: number;
    readonly name: string;
    readonly enabled: boolean;
    readonly version: number;
    readonly origin: WiredProgramOrigin;
    readonly nodeCount: number;
    readonly state: WiredProgramState;
};

/** One thing the compiler will not accept, and the node it is about ('' for the program). */
export type WiredRefusal = {
    readonly nodeKey: string;
    readonly message: string;
};

/** One variable the room declares, with its live room-scoped value when it has one. */
export type WiredVariableRow = {
    readonly name: string;
    readonly displayName: string;
    readonly scope: WiredVariableScope;
    readonly valueType: WiredValueType;
    readonly persistent: boolean;
    readonly defaultJson: string;
    readonly valueJson: string | undefined;
};

export type WiredStatusRow = {
    readonly name: string;
    readonly origin: WiredProgramOrigin;
    readonly breakerOpen: boolean;
    readonly openForTicks: number;
    readonly breakerTrips: number;
    readonly lastStruckBy: number;
    readonly schedule: string;
};

export type WiredRuntimeStatus = {
    readonly queuedEvents: number;
    readonly liveJobs: number;
    readonly firingsRun: number;
    readonly firingsRefused: number;
    readonly breakerSkips: number;
    readonly breakersOpened: number;
    readonly programs: readonly WiredStatusRow[];
};

/** Where the open program stands against the room: what the save strip says (C5). */
export type WiredSaveState = 'clean' | 'queued' | 'saving' | 'refused' | 'conflict' | 'denied';

/** A document the board cannot edit, shown as it is with the reason. */
export type WiredReadOnly = {
    readonly reason: string;
    readonly name: string;
    readonly nodes: readonly WiredNode[];
};

/** The program on the board: the draft the author edits, against the version the room holds. */
export type WiredOpenProgram = {
    /** zero until the first save lands */
    readonly id: number;
    readonly serverVersion: number;
    readonly program: WiredProgram | undefined;
    readonly readOnly: WiredReadOnly | undefined;
    /** the draft has something the room has not accepted yet */
    readonly dirty: boolean;
};

/** The one dialog open over the board, if any — a tile's, the chooser, or the program's own. */
export type WiredDialog =
    | { readonly kind: 'node'; readonly key: string; readonly isNew: boolean }
    | { readonly kind: 'chooser'; readonly placement: WiredPlacement; readonly family: WiredFamily }
    | { readonly kind: 'program' }
    | { readonly kind: 'variables' };

/** The server caps saves at one a second per room; a save inside the window waits it out. */
const MIN_SAVE_INTERVAL_MS = 1000;

const MIN_HEIGHT = 240;
const DEFAULT_HEIGHT_FRACTION = 0.5;
const MAX_HEIGHT_FRACTION = 0.7;
const NEW_PROGRAM_NAME = 'New program';

const messageOf = (result: WiredSaveResult): string => {
    switch (result) {
        case WiredSaveResult.InvalidDocument:
            return 'The room could not read this program';
        case WiredSaveResult.InvalidName:
            return 'The name is not allowed';
        case WiredSaveResult.NotFound:
            return 'This program no longer exists';
        case WiredSaveResult.AlreadyExists:
            return 'A program with this name exists';
        case WiredSaveResult.TooLarge:
            return 'This program is too large';
        case WiredSaveResult.TooManyPrograms:
            return 'This room has as many programs as it may';
        default:
            return 'Not saved';
    }
};

/*
 * The editor's domain state: the vocabulary the forms are rendered from, the room's
 * programs, the one open on the board, the dialog over it and the save machine (C5).
 *
 * One rule fixes what the last editor got wrong (D-E6): a program is a VALUE. Every edit
 * is a pure function in model/wiredGraph that returns the next value, and `open` is
 * swapped wholesale, so every tile re-renders from it. Nothing here mutates inside a
 * document, and nothing here renders or listens — the handlers write, the views read,
 * every composer leaves from an action below.
 */
export class WiredState {
    /** the vocabulary as the server published it, or undefined until it lands */
    vocabulary: WiredVocabulary | undefined = $state.raw(undefined);
    /** what to quote on the next request so the server can answer with nothing */
    vocabularyHash = $state(0);
    /** the server sent a vocabulary this client cannot read: newer than it, or malformed */
    vocabularyRefused = $state(false);

    programs: WiredProgramRow[] = $state.raw([]);
    hasListed = $state(false);
    /** the room answered that this player may not author here */
    denied = $state(false);

    open: WiredOpenProgram | undefined = $state.raw(undefined);
    /** what the room refused about the open program, from a load or a save */
    refusals: WiredRefusal[] = $state.raw([]);
    saveState: WiredSaveState = $state('clean');
    /** somebody else saved the open program over the version on the board (D-W19) */
    changedBy: { readonly name: string; readonly version: number } | undefined = $state.raw(undefined);

    dialog: WiredDialog | undefined = $state.raw(undefined);

    variables: WiredVariableRow[] = $state.raw([]);
    status: WiredRuntimeStatus | undefined = $state.raw(undefined);

    /** the band's height in px; read once from the tab, owned by the drag afterwards */
    height = $state(0);

    private readonly timers = new TimerBag();
    private saving = false;
    private queued = false;
    private savePending = false;
    private lastSaveAt = 0;
    /** which program the save in flight is for; a switch mid-flight leaves its answer to the list */
    private inFlightId = -1;

    constructor() {
        connectionScope.onReset(() => {
            this.vocabulary = undefined;
            this.vocabularyHash = 0;
            this.vocabularyRefused = false;
        });

        roomScope.onReset(() => this.resetRoom());
    }

    get isPicking(): boolean {
        return roomPick.isPicking;
    }

    /** How the reader tells a type's kind and ports: the vocabulary's word, or the id's own. */
    get typeInfo(): WiredTypeInfo {
        return typeInfoOf(this.vocabulary);
    }

    get board(): WiredBoard | undefined {
        const program = this.open?.program;

        return program ? boardOf(program, this.typeInfo) : undefined;
    }

    /** What the compiler would refuse, said before the save leaves. */
    get problems(): WiredProblem[] {
        const program = this.open?.program;

        return program ? problemsOf(program, this.vocabulary) : [];
    }

    /** The rows the tab strip shows: the room's, plus the one not saved yet. */
    get tabs(): WiredProgramRow[] {
        const open = this.open;

        if (!open || open.id > 0) return this.programs;

        return [
            ...this.programs,
            {
                id: 0,
                name: open.program?.name ?? NEW_PROGRAM_NAME,
                enabled: false,
                version: 0,
                origin: 0,
                nodeCount: open.program?.nodes.length ?? 0,
                state: 0,
            },
        ];
    }

    nodeType(type: string): WiredNodeType | undefined {
        return this.vocabulary?.nodes.find(node => node.type === type);
    }

    node(key: string): WiredNode | undefined {
        return this.open?.program?.nodes.find(node => node.key === key);
    }

    /** The messages about one tile: the room's refusals first, then what would be refused. */
    problemsAt(key: string): string[] {
        return [
            ...this.refusals.filter(refusal => refusal.nodeKey === key).map(refusal => refusal.message),
            ...this.problems.filter(problem => problem.nodeKey === key).map(problem => problem.message),
        ];
    }

    // ---- what the handlers write ----

    setVocabulary(hash: number, json: string): void {
        // an empty document is the server agreeing with the hash we quoted
        if (!json) return;

        const parsed = parseVocabulary(json);

        // the hash is stamped only once the document is read, so a document this client
        // cannot read is asked for again next time rather than agreed with forever
        this.vocabulary = parsed;
        this.vocabularyRefused = parsed === undefined;
        this.vocabularyHash = parsed ? hash : 0;
    }

    setPrograms(programs: WiredProgramRow[], denied: boolean): void {
        this.programs = programs;
        this.hasListed = true;
        this.denied = denied;

        const open = this.open;

        // a program deleted elsewhere cannot stay open over a list that no longer has it
        if (open && open.id > 0 && !programs.some(row => row.id === open.id)) {
            this.open = undefined;
            this.refusals = [];
            this.dialog = undefined;
        }

        // the board always shows a program when the room has one
        if (!this.open && programs.length > 0 && !denied) this.openProgram(programs[0].id);
    }

    setProgram(id: number, version: number, documentJson: string, refusals: WiredRefusal[]): void {
        const document = parseDocument(documentJson);
        const reading = document ? readProgram(document, this.typeInfo) : undefined;

        this.open = {
            id,
            serverVersion: version,
            program: reading?.ok === true ? reading.program : undefined,
            readOnly:
                reading === undefined
                    ? { reason: 'The document is not JSON', name: '', nodes: [] }
                    : reading.ok
                      ? undefined
                      : { reason: reading.reason, name: reading.name, nodes: reading.nodes },
            dirty: false,
        };

        this.refusals = refusals;
        this.saveState = 'clean';
        this.changedBy = undefined;
        this.dialog = undefined;
        this.queued = false;
    }

    setSaveResult(programId: number, version: number, result: WiredSaveResult, refusals: WiredRefusal[]): void {
        this.saving = false;
        this.lastSaveAt = Date.now();

        const open = this.open;

        // the answer belongs to a program the board has moved on from; the list still moves
        if (!open || this.inFlightId !== open.id) {
            this.listPrograms();

            return;
        }

        switch (result) {
            case WiredSaveResult.Saved:
                this.open = {
                    ...open,
                    id: programId > 0 ? programId : open.id,
                    serverVersion: version,
                    dirty: this.queued,
                };
                this.refusals = [];
                this.changedBy = undefined;
                this.saveState = this.queued ? 'queued' : 'clean';
                this.listPrograms();

                if (this.queued) this.requestSave();

                return;
            case WiredSaveResult.TooSoon:
                // the cap is a cadence, not a refusal: wait it out and send again
                this.saveState = 'queued';
                this.timers.timeout(() => this.requestSave(), MIN_SAVE_INTERVAL_MS);

                return;
            case WiredSaveResult.VersionMismatch:
                // quoting the version the answer carried is what makes "keep mine" a legal save
                this.open = { ...open, serverVersion: version > 0 ? version : open.serverVersion };
                this.saveState = 'conflict';

                return;
            case WiredSaveResult.Denied:
                this.saveState = 'denied';
                this.denied = true;

                return;
            case WiredSaveResult.Refused:
                this.open = { ...open, serverVersion: version > 0 ? version : open.serverVersion };
                this.refusals = refusals;
                this.saveState = 'refused';

                return;
            default:
                this.refusals = [{ nodeKey: '', message: messageOf(result) }];
                this.saveState = 'refused';
        }
    }

    setProgramChanged(programId: number, version: number, byPlayerId: number, byName: string): void {
        // our own save, announced back to us
        if (byPlayerId === user.info.userId) return;

        const open = this.open;

        if (open && open.id === programId && version > open.serverVersion) {
            if (!open.dirty && !this.saving && this.saveState === 'clean') {
                // nothing of ours to lose: the board follows the room (D-E13)
                this.openProgram(programId);
            } else {
                this.changedBy = { name: byName, version };
            }
        }

        if (windows.isVisible('wired')) this.listPrograms();
        else windows.setBadge('wired', true);
    }

    setVariables(variables: WiredVariableRow[]): void {
        this.variables = variables;
    }

    setStatus(status: WiredRuntimeStatus): void {
        this.status = status;
    }

    // ---- what the views ask for ----

    /** The editor's handshake: the vocabulary it renders from, then the room's programs. */
    refresh(): void {
        windows.setBadge('wired', false);

        socket.send(
            new WiredGetVocabularyComposer({ vocabularyHash: this.vocabularyHash }),
            new WiredListProgramsComposer({}),
            new WiredGetVariablesComposer({}),
        );
    }

    listPrograms(): void {
        socket.send(new WiredListProgramsComposer({}));
    }

    openProgram(programId: number): void {
        socket.send(new WiredGetProgramComposer({ programId }));
    }

    /** The tab strip: the program already on the board stays. */
    selectProgram(programId: number): void {
        if (this.open?.id === programId) return;

        this.openProgram(programId);
    }

    /** A program that exists only here until its first save lands. */
    createProgram(): void {
        this.open = {
            id: 0,
            serverVersion: 0,
            program: emptyProgram(NEW_PROGRAM_NAME),
            readOnly: undefined,
            dirty: false,
        };
        this.refusals = [];
        this.saveState = 'clean';
        this.changedBy = undefined;
        this.dialog = { kind: 'program' };
    }

    rename(name: string): void {
        const program = this.open?.program;

        if (!program || name.trim().length === 0) return;

        this.commit(renameProgram(program, name.trim()));
    }

    setEnabled(programId: number, enabled: boolean): void {
        // the room re-lists for every editor (S2); the row moves now so the switch does not lag
        this.programs = this.programs.map(row => (row.id === programId ? { ...row, enabled } : row));

        socket.send(new WiredSetProgramEnabledComposer({ programId, enabled }));
    }

    deleteProgram(programId: number): void {
        if (programId > 0) socket.send(new WiredDeleteProgramComposer({ programId }));

        if (this.open?.id === programId) {
            this.open = undefined;
            this.refusals = [];
            this.dialog = undefined;
            this.saveState = 'clean';
        }
    }

    /** The other author's version replaces the draft. */
    reloadTheirs(): void {
        const open = this.open;

        if (open && open.id > 0) this.openProgram(open.id);
    }

    /** The draft is saved over the other author's version, quoting theirs. */
    keepMine(): void {
        const open = this.open;

        if (!open) return;

        const version = this.changedBy?.version ?? open.serverVersion;

        this.open = { ...open, serverVersion: Math.max(version, open.serverVersion), dirty: true };
        this.changedBy = undefined;
        this.requestSave();
    }

    refreshStatus(): void {
        socket.send(new WiredGetStatusComposer({}));
    }

    defineVariable(variable: {
        name: string;
        displayName: string;
        scope: WiredVariableScope;
        valueType: WiredValueType;
        persistent: boolean;
        defaultJson: string;
    }): void {
        socket.send(new WiredDefineVariableComposer(variable));
    }

    deleteVariable(name: string): void {
        socket.send(new WiredDeleteVariableComposer({ name }));
    }

    setVariable(name: string, subjectKind: WiredSubjectKind, subjectId: number, valueJson: string): void {
        socket.send(new WiredSetVariableComposer({ name, subjectKind, subjectId, valueJson }));
    }

    // ---- the dialogs ----

    openDialog(dialog: WiredDialog): void {
        this.dialog = dialog;
    }

    closeDialog(): void {
        const dialog = this.dialog;

        // a node placed for its dialog and never saved was never wanted
        if (dialog?.kind === 'node' && dialog.isNew) this.dropUnsaved(dialog.key);

        this.dialog = undefined;
    }

    /** A column's or a box's "+": the chooser, pre-filtered to what lands there. */
    startAdd(placement: WiredPlacement, family: WiredFamily): void {
        if (!this.open?.program) return;

        this.dialog = { kind: 'chooser', placement, family };
    }

    /**
     * The chooser's answer. A type with a required field is placed and opened for its
     * settings before anything is saved; one with none is placed and saved at once.
     */
    choose(nodeType: WiredNodeType): void {
        const open = this.open;
        const dialog = this.dialog;

        if (!open?.program || dialog?.kind !== 'chooser') return;

        const key = freshKey(open.program, nodeType.type);
        const node: WiredNode = { key, type: nodeType.type, override: false, config: defaultConfig(nodeType) };
        const program = addNode(open.program, node, dialog.placement, this.typeInfo);

        if (needsConfiguring(nodeType)) {
            this.open = { ...open, program };
            this.dialog = { kind: 'node', key, isNew: true };

            return;
        }

        this.dialog = undefined;
        this.commit(program);
    }

    /** A tile's dialog saved: its config and, for a trigger, whether it takes over. */
    saveNode(key: string, config: Readonly<Record<string, unknown>>, override: boolean): void {
        const program = this.open?.program;

        if (!program) return;

        this.dialog = undefined;
        this.commit(setOverride(setConfig(program, key, config), key, override));
    }

    remove(key: string): void {
        const program = this.open?.program;

        if (!program) return;

        if (this.dialog?.kind === 'node' && this.dialog.key === key) this.dialog = undefined;

        this.commit(removeNode(program, key));
    }

    move(key: string, delta: -1 | 1): void {
        const program = this.open?.program;

        if (!program) return;

        const next = moveNode(program, key, delta, this.typeInfo);

        if (next !== program) this.commit(next);
    }

    /**
     * Asks the room to point at something for a dialog's field and hands the answer back
     * shaped for the field; undefined when the author cancelled, so the field keeps what
     * it had. The band collapses to its strip while the room is being asked (D-E3).
     */
    async pick(kind: WiredFieldKind, prompt: string): Promise<unknown> {
        const stage = room.stage;
        const asked = PICKS[kind];

        if (!stage || !asked) return undefined;

        const result = await roomPick.start(stage, asked.mode, prompt, asked.single ? 1 : 0);

        if (!result) return undefined;

        const picked = pickValue(result, kind);

        return asked.single ? picked[0] : picked;
    }

    cancelPick(): void {
        roomPick.cancel();
    }

    commitPick(): void {
        roomPick.commit();
    }

    // ---- the band ----

    /** The band's height, clamped to what the screen allows. */
    heightFor(screenHeight: number): number {
        const max = Math.round(screenHeight * MAX_HEIGHT_FRACTION);
        const wanted = this.height > 0 ? this.height : Math.round(screenHeight * DEFAULT_HEIGHT_FRACTION);

        return Math.min(max, Math.max(MIN_HEIGHT, wanted));
    }

    setHeight(height: number): void {
        this.height = Math.round(height);

        writeTabValue('wiredOverlayHeight', String(this.height));
    }

    restoreHeight(): void {
        const saved = Number(readTabValue('wiredOverlayHeight'));

        if (Number.isFinite(saved) && saved > 0) this.height = saved;
    }

    // ---- the save machine ----

    /** Every edit runs through here: the draft moves, and a save is asked for. */
    private commit(program: WiredProgram): void {
        const open = this.open;

        if (!open) return;

        this.open = { ...open, program, dirty: true };
        this.requestSave();
    }

    private requestSave(): void {
        if (!this.open?.program) return;

        if (this.saving) {
            this.queued = true;
            this.saveState = 'queued';

            return;
        }

        const wait = this.lastSaveAt + MIN_SAVE_INTERVAL_MS - Date.now();

        if (wait > 0) {
            this.saveState = 'queued';

            if (!this.savePending) {
                this.savePending = true;
                this.timers.timeout(() => {
                    this.savePending = false;
                    this.requestSave();
                }, wait);
            }

            return;
        }

        this.sendSave();
    }

    private sendSave(): void {
        const open = this.open;
        const program = open?.program;

        if (!open || !program) return;

        this.saving = true;
        this.queued = false;
        this.inFlightId = open.id;
        this.saveState = 'saving';

        socket.send(
            new WiredSaveProgramComposer({
                programId: open.id,
                expectedVersion: open.serverVersion,
                documentJson: serializeDocument(writeDocument(program, this.typeInfo)),
            }),
        );
    }

    private dropUnsaved(key: string): void {
        const open = this.open;

        if (!open?.program) return;

        this.open = { ...open, program: removeNode(open.program, key) };
    }

    private resetRoom(): void {
        this.timers.disposeAll();
        this.programs = [];
        this.hasListed = false;
        this.denied = false;
        this.open = undefined;
        this.refusals = [];
        this.saveState = 'clean';
        this.changedBy = undefined;
        this.dialog = undefined;
        this.variables = [];
        this.status = undefined;
        this.saving = false;
        this.queued = false;
        this.savePending = false;
        this.lastSaveAt = 0;
        this.inFlightId = -1;
    }
}

/** What each pickable field kind asks the room for, and whether it takes one answer. */
const PICKS: Partial<Record<WiredFieldKind, { mode: RoomPickMode; single: boolean }>> = {
    Tile: { mode: 'tile', single: true },
    TileSet: { mode: 'tile', single: false },
    Furni: { mode: 'furni', single: true },
    FurniPicks: { mode: 'furni', single: false },
    FurniDefinition: { mode: 'furni', single: true },
    PlayerPicks: { mode: 'player', single: false },
};

/**
 * What a pick writes into a config field: persistent ids, plus the placement and type a
 * snapshot needs so the editor can name the list without the room. A FurniDefinition keeps
 * only the type of what was clicked — that is the point of clicking one example (D-W21).
 */
const pickValue = (result: RoomPickResult, kind: WiredFieldKind): unknown[] => {
    switch (result.mode) {
        case 'furni':
            if (kind === 'FurniDefinition') return result.furni.map(pick => pick.definitionId);
            if (kind === 'Furni') return result.furni.map(pick => pick.furniId);

            return result.furni.map(pick => ({
                furniId: pick.furniId,
                x: pick.x,
                y: pick.y,
                z: pick.z,
                rotation: pick.rotation,
                definitionId: pick.definitionId,
            }));
        case 'player':
            return result.players.map(pick => pick.playerId);
        case 'tile':
            return result.tiles.map(tile => ({ x: tile.x, y: tile.y }));
    }
};

export const wired = new WiredState();
