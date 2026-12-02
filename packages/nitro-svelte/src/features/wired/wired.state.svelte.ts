import {
    RoomObjectCategoryEnum,
    SecurityLevelEnum,
    RoomObjectVariableEnum,
    WiredSaveResult,
    WiredSubjectKind,
    WiredValueType,
    WiredVariableScope,
} from '@nitrodevco/nitro-api';
import type { WiredProgramOrigin, WiredProgramState } from '@nitrodevco/nitro-api';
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

import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '#base/features/room/api';
import type {
    RoomPickClick,
    RoomPickField,
    RoomPickPlan,
} from '#base/features/room/api';
import { user } from '#base/features/user/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { readTabValue, writeTabValue } from '#base/runtime/session/tabStorage';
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
import type { WiredProgram, WiredTypeInfo } from './model/wiredLayout';
import {
    emptyProgram,
    readProgram,
    typeInfoOf,
    writeDocument,
} from './model/wiredLayout';
import { pickFieldOf, pickFormsOf, valueAfterClick } from './model/wiredPickFields';
import type { WiredProblem } from './model/wiredValidation';
import { problemsOf } from './model/wiredValidation';
import type { WiredNodeType, WiredVocabulary } from './model/wiredVocabulary';
import {
    defaultConfig,
    needsConfiguring,
    parseVocabulary,
} from './model/wiredVocabulary';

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

/** A value one piece of furniture holds under a defined name: its role, its score (D-E33). */
export type WiredFurniValue = {
    readonly name: string;
    readonly furniId: number;
    readonly valueJson: string;
};

/** One piece of furniture as the roles panel names it: the id the room keys it by, the type it is drawn as. */
export type WiredPiece = {
    readonly furniId: number;
    readonly definitionId: number;
    readonly category: RoomObjectCategoryEnum;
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
export type WiredSaveState =
    'clean' | 'queued' | 'saving' | 'refused' | 'conflict' | 'denied';

/** A document the script cannot edit, shown as it is with the reason. */
export type WiredReadOnly = {
    readonly reason: string;
    readonly name: string;
    readonly nodes: readonly WiredNode[];
};

/** The program on the script: the draft the author edits, against the version the room holds. */
export type WiredOpenProgram = {
    /** zero until the first save lands */
    readonly id: number;
    readonly serverVersion: number;
    readonly program: WiredProgram | undefined;
    readonly readOnly: WiredReadOnly | undefined;
    /** the draft has something the room has not accepted yet */
    readonly dirty: boolean;
};

/** A dialog's unsaved settings; the program takes them only on its Save. */
export type WiredDraft = {
    readonly config: Readonly<Record<string, unknown>>;
    readonly override: boolean;
};

/** The field the room's clicks go to: one dialog and one of its pick fields (D-E40). */
export type WiredArmed = {
    readonly instance: string;
    readonly field: string;
};

/** The windows open beside the editor (D-E31): a block's dialog, the chooser, the program's own. Each is its own panel. */
export type WiredDialog =
    | {
          readonly kind: 'node';
          readonly instance: string;
          readonly key: string;
          readonly isNew: boolean;
          readonly draft: WiredDraft;
          /** the pick field the room answered for this dialog last, re-armed when it comes forward */
          readonly armedField: string | undefined;
      }
    | {
          readonly kind: 'chooser';
          readonly instance: string;
          readonly placement: WiredPlacement;
          readonly family: WiredFamily;
      }
    | { readonly kind: 'program'; readonly instance: string }
    | {
          /** the roles panel: the piece under the author's hand, and what every piece holds */
          readonly kind: 'furni';
          readonly instance: string;
          readonly piece: WiredPiece | undefined;
      };

export type WiredWindowSize = { readonly width: number; readonly height: number };

/** The server caps saves at one a second per room; a save inside the window waits it out. */
const MIN_SAVE_INTERVAL_MS = 1000;

const DEFAULT_WIDTH_FRACTION = 0.46;
const DEFAULT_HEIGHT_FRACTION = 0.7;
const MIN_WIDTH = 360;
const MIN_HEIGHT = 260;
const NEW_PROGRAM_NAME = 'New program';
/** The name a piece's role goes under when the room defines nothing for it yet; any Entity-scoped text does the same job. */
export const ROLE_VARIABLE = 'role';
/** The roles panel's one pick field: the piece it is about. */
const ROLES_PIECE_FIELD = 'piece';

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
 * programs, the one open on the script, the dialogs beside it and the save machine (C5).
 *
 * One rule fixes what the first editor got wrong (D-E6): a program is a VALUE. Every edit
 * is a pure function in model/wiredGraph that returns the next value, and `open` is
 * swapped wholesale, so every block re-renders from it. A dialog's draft lives here too,
 * so the room can write a pick straight into it (D-E40): one dialog's pick field is
 * ARMED, the picture the room lights is derived from the drafts, and a room click lands
 * in the armed field through `pickClicked`. Nothing here mutates inside a document, and
 * nothing here renders or listens — the handlers write, the views read, every composer
 * leaves from an action below.
 */
export class WiredState {
    private menuButtonEnabled = $state(false);
    private canReadInRoom = $state(false);

    get hasToolbarButton(): boolean {
        return (
            this.menuButtonEnabled &&
            (room.isOwner ||
                user.securityLevel >= SecurityLevelEnum.Employee ||
                this.canReadInRoom)
        );
    }

    setMenuButtonEnabled(enabled: boolean): void {
        this.menuButtonEnabled = enabled;
    }

    setRoomReadPermission(allowed: boolean): void {
        this.canReadInRoom = allowed;
    }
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
    /** somebody else saved the open program over the version on the script (D-W19) */
    changedBy: { readonly name: string; readonly version: number } | undefined =
        $state.raw(undefined);

    /** the panels open beside the editor, oldest first */
    dialogs: WiredDialog[] = $state.raw([]);
    /** the pick field the room's clicks go to, or undefined while the room is the player's again (D-E40) */
    armed: WiredArmed | undefined = $state.raw(undefined);

    variables: WiredVariableRow[] = $state.raw([]);
    /** what the room's furniture holds, one row per piece and name */
    furniValues: WiredFurniValue[] = $state.raw([]);
    status: WiredRuntimeStatus | undefined = $state.raw(undefined);

    /** the editor window's size; undefined until the author resizes it or the tab remembers one */
    windowSize: WiredWindowSize | undefined = $state.raw(undefined);

    private readonly timers = new TimerBag();
    private saving = false;
    private queued = false;
    private savePending = false;
    private lastSaveAt = 0;
    /** which program the save in flight is for; a switch mid-flight leaves its answer to the list */
    private inFlightId = -1;
    private nextInstance = 1;

    constructor() {
        connectionScope.onReset(() => {
            this.menuButtonEnabled = false;
            this.vocabulary = undefined;
            this.vocabularyHash = 0;
            this.vocabularyRefused = false;
        });

        roomScope.onReset(() => this.resetRoom());
    }

    /**
     * What the room lights and answers to (D-E40): every pick field of the armed dialog
     * with what its draft holds, and which of them the clicks go to. Undefined while
     * nothing is armed, or when the armed dialog is gone.
     */
    get pickPlan(): RoomPickPlan | undefined {
        const armed = this.armed;
        const dialog = armed ? this.dialog(armed.instance) : undefined;

        if (!armed || !dialog) return undefined;

        if (dialog.kind === 'furni') {
            return {
                fields: [
                    {
                        id: ROLES_PIECE_FIELD,
                        forms: ['furni'],
                        furni: dialog.piece ? [{ furniId: dialog.piece.furniId }] : [],
                        tiles: [],
                        definition: undefined,
                    },
                ],
                armed: ROLES_PIECE_FIELD,
            };
        }

        if (dialog.kind !== 'node') return undefined;

        const fields = this.pickFieldsOf(dialog);

        return fields.some(field => field.id === armed.field)
            ? { fields, armed: armed.field }
            : undefined;
    }

    /** Whether a dialog's field is the one the room answers, for the field to show it. */
    isArmed(instance: string, field: string): boolean {
        return this.armed?.instance === instance && this.armed.field === field;
    }

    /** How the reader tells a type's kind and ports: the vocabulary's word, or the id's own. */
    get typeInfo(): WiredTypeInfo {
        return typeInfoOf(this.vocabulary);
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

    /** The messages about one block: the room's refusals first, then what would be refused. */
    problemsAt(key: string): string[] {
        return [
            ...this.refusals
                .filter(refusal => refusal.nodeKey === key)
                .map(refusal => refusal.message),
            ...this.problems
                .filter(problem => problem.nodeKey === key)
                .map(problem => problem.message),
        ];
    }

    /** Whether a block has its dialog open. */
    isEditing(key: string): boolean {
        return this.dialogs.some(
            dialog => dialog.kind === 'node' && dialog.key === key,
        );
    }

    dialog(instance: string): WiredDialog | undefined {
        return this.dialogs.find(dialog => dialog.instance === instance);
    }

    /** The variables a piece of furniture can hold: those defined for a thing rather than the room. */
    get entityVariables(): WiredVariableRow[] {
        return this.variables.filter(row => row.scope === WiredVariableScope.Entity);
    }

    /** Every piece holding at least one value, in the order the room listed them. */
    get piecesWithValues(): number[] {
        const seen: number[] = [];

        for (const row of this.furniValues) {
            if (!seen.includes(row.furniId)) seen.push(row.furniId);
        }

        return seen;
    }

    /** What one piece holds under a name, or undefined when nothing was written for it. */
    furniValue(furniId: number, name: string): string | undefined {
        return this.furniValues.find(
            row => row.furniId === furniId && row.name === name,
        )?.valueJson;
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
            this.closeDialogs();
        }

        // the script always shows a program when the room has one
        if (!this.open && programs.length > 0 && !denied)
            this.openProgram(programs[0].id);
    }

    setProgram(
        id: number,
        version: number,
        documentJson: string,
        refusals: WiredRefusal[],
    ): void {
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
                      : {
                            reason: reading.reason,
                            name: reading.name,
                            nodes: reading.nodes,
                        },
            dirty: false,
        };

        this.refusals = refusals;
        this.saveState = 'clean';
        this.changedBy = undefined;
        this.closeDialogs();
        this.queued = false;
    }

    setSaveResult(
        programId: number,
        version: number,
        result: WiredSaveResult,
        refusals: WiredRefusal[],
    ): void {
        this.saving = false;
        this.lastSaveAt = Date.now();

        const open = this.open;

        // the answer belongs to a program the script has moved on from; the list still moves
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
                this.open = {
                    ...open,
                    serverVersion: version > 0 ? version : open.serverVersion,
                };
                this.saveState = 'conflict';

                return;
            case WiredSaveResult.Denied:
                this.saveState = 'denied';
                this.denied = true;

                return;
            case WiredSaveResult.Refused:
                this.open = {
                    ...open,
                    serverVersion: version > 0 ? version : open.serverVersion,
                };
                this.refusals = refusals;
                this.saveState = 'refused';

                return;
            default:
                this.refusals = [{ nodeKey: '', message: messageOf(result) }];
                this.saveState = 'refused';
        }
    }

    setProgramChanged(
        programId: number,
        version: number,
        byPlayerId: number,
        byName: string,
    ): void {
        // our own save, announced back to us
        if (byPlayerId === user.info.userId) return;

        const open = this.open;

        if (open && open.id === programId && version > open.serverVersion) {
            if (!open.dirty && !this.saving && this.saveState === 'clean') {
                // nothing of ours to lose: the script follows the room (D-E13)
                this.openProgram(programId);
            } else {
                this.changedBy = { name: byName, version };
            }
        }

        if (windows.isVisible('wired')) this.listPrograms();
        else windows.setBadge('wired', true);
    }

    setVariables(variables: WiredVariableRow[], furniValues: WiredFurniValue[]): void {
        this.variables = variables;
        this.furniValues = furniValues;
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

    /** The tab strip: the program already on the script stays. */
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
        this.closeDialogs();
        this.dialogs = [{ kind: 'program', instance: this.instance() }];
    }

    rename(name: string): void {
        const program = this.open?.program;

        if (!program || name.trim().length === 0) return;

        this.commit(renameProgram(program, name.trim()));
    }

    setEnabled(programId: number, enabled: boolean): void {
        // the room re-lists for every editor (S2); the row moves now so the switch does not lag
        this.programs = this.programs.map(row =>
            row.id === programId ? { ...row, enabled } : row,
        );

        socket.send(new WiredSetProgramEnabledComposer({ programId, enabled }));
    }

    deleteProgram(programId: number): void {
        if (programId > 0) socket.send(new WiredDeleteProgramComposer({ programId }));

        if (this.open?.id === programId) {
            this.open = undefined;
            this.refusals = [];
            this.closeDialogs();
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

        this.open = {
            ...open,
            serverVersion: Math.max(version, open.serverVersion),
            dirty: true,
        };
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

    setVariable(
        name: string,
        subjectKind: WiredSubjectKind,
        subjectId: number,
        valueJson: string,
    ): void {
        socket.send(
            new WiredSetVariableComposer({ name, subjectKind, subjectId, valueJson }),
        );
    }

    // ---- roles ----

    /** The roles panel: one, brought forward when it is already open. */
    openRolesDialog(): void {
        const existing = this.dialogs.find(dialog => dialog.kind === 'furni');

        if (existing) {
            windows.bringToFront('wired', existing.instance);

            return;
        }

        this.dialogs = [
            ...this.dialogs,
            { kind: 'furni', instance: this.instance(), piece: undefined },
        ];
    }

    /** The piece the roles panel is about; nothing happens while the panel is shut. */
    inspect(piece: WiredPiece): void {
        this.dialogs = this.dialogs.map(dialog =>
            dialog.kind === 'furni' ? { ...dialog, piece } : dialog,
        );
    }

    /** A piece clicked in the room, named by its object. */
    inspectObject(objectId: number, category: RoomObjectCategoryEnum): void {
        const piece = this.pieceOf(objectId, category);

        if (piece) this.inspect(piece);
    }

    /** The roles panel asks the room for one piece: the next furni clicked is the one it is about. */
    armRoles(): void {
        this.openRolesDialog();

        const panel = this.dialogs.find(dialog => dialog.kind === 'furni');

        if (panel) this.armed = { instance: panel.instance, field: ROLES_PIECE_FIELD };
    }

    /** What one piece holds under a defined name; the room answers with the whole list. */
    setPieceValue(furniId: number, name: string, valueJson: string): void {
        this.setVariable(name, WiredSubjectKind.Furni, furniId, valueJson);
    }

    /** A piece's role as text, defining the variable first when the room has none for it. */
    assignRole(furniId: number, role: string): void {
        if (!this.variables.some(row => row.name === ROLE_VARIABLE)) {
            this.defineVariable({
                name: ROLE_VARIABLE,
                displayName: 'Role',
                scope: WiredVariableScope.Entity,
                valueType: WiredValueType.Text,
                persistent: true,
                defaultJson: '',
            });
        }

        this.setPieceValue(furniId, ROLE_VARIABLE, JSON.stringify(role));
    }

    /** The type a piece in the room is drawn as, copied off its handle and the handle dropped (rule 8); undefined when the room does not hold it. */
    pieceOf(
        furniId: number,
        category?: RoomObjectCategoryEnum,
    ): WiredPiece | undefined {
        const stage = room.stage;

        if (!stage) return undefined;

        const candidates =
            category === undefined
                ? [RoomObjectCategoryEnum.Floor, RoomObjectCategoryEnum.Wall]
                : [category];

        for (const candidate of candidates) {
            const handle = stage.objects.get(candidate, furniId);

            if (!handle) continue;

            return {
                furniId,
                definitionId:
                    handle.getModelValue<number>(
                        RoomObjectVariableEnum.FurnitureTypeId,
                    ) ?? 0,
                category: candidate,
            };
        }

        return undefined;
    }

    // ---- the dialogs ----

    /** A block's dialog: the one already open for it comes forward, else a new one opens on its settings. */
    openNodeDialog(key: string): void {
        const existing = this.dialogs.find(
            dialog => dialog.kind === 'node' && dialog.key === key,
        );

        if (existing) {
            windows.bringToFront('wired', existing.instance);

            return;
        }

        const node = this.node(key);

        if (!node) return;

        const instance = this.instance();

        this.dialogs = [
            ...this.dialogs,
            {
                kind: 'node',
                instance,
                key,
                isNew: false,
                draft: { config: { ...node.config }, override: node.override },
                armedField: undefined,
            },
        ];

        this.armFirst(instance);
    }

    openProgramDialog(): void {
        if (!this.open) return;

        const existing = this.dialogs.find(dialog => dialog.kind === 'program');

        if (existing) {
            windows.bringToFront('wired', existing.instance);

            return;
        }

        this.dialogs = [
            ...this.dialogs,
            { kind: 'program', instance: this.instance() },
        ];
    }

    /** What a dialog's controls hold right now; the program takes it on Save. */
    setDraft(
        instance: string,
        config: Readonly<Record<string, unknown>>,
        override: boolean,
    ): void {
        this.dialogs = this.dialogs.map(dialog =>
            dialog.kind === 'node' && dialog.instance === instance
                ? { ...dialog, draft: { config, override } }
                : dialog,
        );
    }

    closeDialog(instance: string): void {
        const dialog = this.dialog(instance);

        if (!dialog) return;

        this.dialogs = this.dialogs.filter(
            candidate => candidate.instance !== instance,
        );

        if (this.armed?.instance === instance) this.armed = undefined;

        // a block placed for its dialog and never saved was never wanted
        if (dialog.kind === 'node' && dialog.isNew) this.dropUnsaved(dialog.key);
    }

    /** A block's dialog saved: its config and, for a trigger, whether it takes over. */
    saveDialog(instance: string): void {
        const dialog = this.dialog(instance);
        const program = this.open?.program;

        if (!program || dialog?.kind !== 'node') return;

        const nodeType = this.nodeType(this.node(dialog.key)?.type ?? '');
        const config = nodeType
            ? schemaOnly(dialog.draft.config, nodeType)
            : dialog.draft.config;

        this.dialogs = this.dialogs.filter(
            candidate => candidate.instance !== instance,
        );

        if (this.armed?.instance === instance) this.armed = undefined;

        this.commit(
            setOverride(
                setConfig(program, dialog.key, config),
                dialog.key,
                dialog.draft.override,
            ),
        );
    }

    /** A "+" on the script: the chooser, pre-filtered to what lands there. One chooser at a time — a second "+" moves it. */
    startAdd(placement: WiredPlacement, family: WiredFamily): void {
        if (!this.open?.program) return;

        const chooser: WiredDialog = {
            kind: 'chooser',
            instance: this.instance(),
            placement,
            family,
        };

        this.dialogs = [
            ...this.dialogs.filter(dialog => dialog.kind !== 'chooser'),
            chooser,
        ];
    }

    /**
     * The chooser's answer. A type with a required field is placed and opened for its
     * settings before anything is saved; one with none is placed and saved at once.
     */
    choose(nodeType: WiredNodeType): void {
        const open = this.open;
        const chooser = this.dialogs.find(dialog => dialog.kind === 'chooser');

        if (!open?.program || chooser?.kind !== 'chooser') return;

        const key = freshKey(open.program, nodeType.type);
        const node: WiredNode = {
            key,
            type: nodeType.type,
            override: false,
            config: defaultConfig(nodeType),
        };
        const program = addNode(open.program, node, chooser.placement);
        const others = this.dialogs.filter(
            dialog => dialog.instance !== chooser.instance,
        );

        if (needsConfiguring(nodeType)) {
            const instance = this.instance();

            this.open = { ...open, program };
            this.dialogs = [
                ...others,
                {
                    kind: 'node',
                    instance,
                    key,
                    isNew: true,
                    draft: { config: node.config, override: false },
                    armedField: undefined,
                },
            ];

            this.armFirst(instance);

            return;
        }

        this.dialogs = others;
        this.commit(program);
    }

    remove(key: string): void {
        const program = this.open?.program;

        if (!program) return;

        const next = removeNode(program, key);
        const kept = next.nodes.map(node => node.key);

        this.dialogs = this.dialogs.filter(
            dialog => dialog.kind !== 'node' || kept.includes(dialog.key),
        );

        if (this.armed && !this.dialog(this.armed.instance)) this.armed = undefined;

        this.commit(next);
    }

    move(key: string, delta: -1 | 1): void {
        const program = this.open?.program;

        if (!program) return;

        const next = moveNode(program, key, delta);

        if (next !== program) this.commit(next);
    }

    // ---- the room as an input (D-E40) ----

    /** A dialog's field takes the room's next clicks; "Pick in room" on a field, or the dialog coming forward. */
    arm(instance: string, field: string): void {
        const dialog = this.dialog(instance);

        if (dialog?.kind !== 'node') return;

        this.armed = { instance, field };
        this.dialogs = this.dialogs.map(candidate =>
            candidate.kind === 'node' && candidate.instance === instance
                ? { ...candidate, armedField: field }
                : candidate,
        );
    }

    /** Escape: the room is the player's again; the dialogs stay as they are. */
    disarm(): void {
        this.armed = undefined;
    }

    /** A dialog clicked into is the one the room answers: its last armed field, else its first (D-E40). */
    focusDialog(instance: string): void {
        const dialog = this.dialog(instance);

        if (dialog?.kind === 'furni') {
            this.armed = { instance, field: ROLES_PIECE_FIELD };

            return;
        }

        if (dialog?.kind !== 'node') return;

        if (dialog.armedField !== undefined) this.arm(instance, dialog.armedField);
        else this.armFirst(instance);
    }

    /** A room click landed in the armed field: the draft takes it, and the room re-lights from the draft. */
    pickClicked(fieldId: string, click: RoomPickClick): void {
        const armed = this.armed;
        const dialog = armed ? this.dialog(armed.instance) : undefined;

        if (dialog?.kind === 'furni') {
            if (click.form === 'furni')
                this.inspect({
                    furniId: click.pick.furniId,
                    definitionId: click.pick.definitionId,
                    category: click.pick.category,
                });

            return;
        }

        // only the armed field is answered; a click for any other names a plan the room no longer holds
        if (dialog?.kind !== 'node' || fieldId !== armed?.field) return;

        const field = this.nodeType(this.node(dialog.key)?.type ?? '')?.fields.find(
            candidate => candidate.name === fieldId,
        );

        if (!field) return;

        const next = valueAfterClick(field, dialog.draft.config[fieldId], click);
        const config: Record<string, unknown> = { ...dialog.draft.config };

        if (next === undefined) delete config[fieldId];
        else config[fieldId] = next;

        this.setDraft(dialog.instance, config, dialog.draft.override);
    }

    /** The first of a dialog's fields the room can answer, in the schema's order; an advanced one only when nothing else can be. */
    private armFirst(instance: string): void {
        const dialog = this.dialog(instance);

        if (dialog?.kind !== 'node') return;

        const fields =
            this.nodeType(this.node(dialog.key)?.type ?? '')?.fields.filter(
                field => pickFormsOf(field).length > 0,
            ) ?? [];
        const first = fields.find(field => !field.advanced) ?? fields.at(0);

        if (first) this.arm(instance, first.name);
    }

    /** A node dialog's fields as the room lights them: those the room can answer, with what the draft holds. */
    private pickFieldsOf(
        dialog: Extract<WiredDialog, { kind: 'node' }>,
    ): RoomPickField[] {
        const nodeType = this.nodeType(this.node(dialog.key)?.type ?? '');

        if (!nodeType) return [];

        return nodeType.fields
            .map(field => pickFieldOf(field, dialog.draft.config[field.name]))
            .filter((field): field is RoomPickField => field !== undefined);
    }

    /** Every panel shut at once, and with them whatever the room was answering. */
    private closeDialogs(): void {
        this.dialogs = [];
        this.armed = undefined;
    }

    // ---- the window ----

    /** The editor window's size: what the author chose, clamped to the screen, else the default share of it. */
    windowSizeFor(screenWidth: number, screenHeight: number): WiredWindowSize {
        const wanted = this.windowSize ?? {
            width: Math.round(screenWidth * DEFAULT_WIDTH_FRACTION),
            height: Math.round(screenHeight * DEFAULT_HEIGHT_FRACTION),
        };

        return {
            width: Math.max(
                MIN_WIDTH,
                Math.min(wanted.width, Math.max(MIN_WIDTH, screenWidth - 24)),
            ),
            height: Math.max(
                MIN_HEIGHT,
                Math.min(wanted.height, Math.max(MIN_HEIGHT, screenHeight - 80)),
            ),
        };
    }

    setWindowSize(width: number, height: number): void {
        this.windowSize = { width: Math.round(width), height: Math.round(height) };

        writeTabValue(
            'wiredWindowSize',
            `${String(this.windowSize.width)},${String(this.windowSize.height)}`,
        );
    }

    restoreWindowSize(): void {
        const [width, height] = (readTabValue('wiredWindowSize') ?? '')
            .split(',')
            .map(Number);

        if (
            Number.isFinite(width) &&
            Number.isFinite(height) &&
            width > 0 &&
            height > 0
        ) {
            this.windowSize = { width, height };
        }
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

    private instance(): string {
        return String(this.nextInstance++);
    }

    private resetRoom(): void {
        this.canReadInRoom = false;
        this.timers.disposeAll();
        this.programs = [];
        this.hasListed = false;
        this.denied = false;
        this.open = undefined;
        this.refusals = [];
        this.saveState = 'clean';
        this.changedBy = undefined;
        this.closeDialogs();
        this.variables = [];
        this.furniValues = [];
        this.status = undefined;
        this.saving = false;
        this.queued = false;
        this.savePending = false;
        this.lastSaveAt = 0;
        this.inFlightId = -1;
    }
}

/**
 * The config with only what the schema names (and a group's member list, which the script
 * owns): a spelling the server still reads but no longer publishes — relocate's old `tile`
 * beside its `to` — must not ride along once the author has answered the new field.
 */
const schemaOnly = (
    config: Readonly<Record<string, unknown>>,
    nodeType: WiredNodeType,
): Record<string, unknown> => {
    const kept: Record<string, unknown> = {};
    const names = [...nodeType.fields.map(field => field.name), 'conditions'];

    for (const [name, value] of Object.entries(config)) {
        if (names.includes(name)) kept[name] = value;
    }

    return kept;
};

export const wired = new WiredState();
