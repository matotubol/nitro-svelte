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
import type {
    RoomPickMode,
    RoomPickResult,
} from '#base/core/room/roomPick.state.svelte';
import { roomPick } from '#base/core/room/roomPick.state.svelte';
import { connectionScope, roomScope } from '#base/lib/Scope';

import type { WiredProgramModel, WiredStep } from './projection';
import { parseDocument, projectProgram, serializeProgram } from './projection';
import type { WiredNodeType, WiredVocabulary } from './vocabulary';
import { defaultConfig, parseVocabulary } from './vocabulary';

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

/** One thing the compiler will not accept, and the node it is about. */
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

/** What the room's runtime reported about one program the last time status was asked for. */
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

/** Where a save is between the author pressing it and the room answering. */
export type WiredSaveState = 'idle' | 'saving' | 'saved' | 'rejected';

/** A program opened for editing: the projected list, or the raw text when it is not a chain. */
export type WiredOpenProgram = {
    /** zero while the program has never been saved */
    id: number;
    version: number;
    model: WiredProgramModel | undefined;
    /** the document as it arrived, shown read-only when the projection refused it */
    rawDocument: string;
    /** why the list could not be projected, or undefined when it could */
    projectionRefusal: string | undefined;
    dirty: boolean;
};

/** A save that came back with something other than "saved". */
const isRejection = (result: WiredSaveResult): boolean =>
    result !== WiredSaveResult.Saved;

let nextKey = 0;

/** A key nothing else in the program uses; the server only asks that it be stable and unique. */
const freshKey = (model: WiredProgramModel, type: string): string => {
    const taken: string[] = [];

    const collect = (steps: WiredStep[]): void => {
        for (const step of steps) {
            taken.push(step.key);
            collect(step.branch);
        }
    };

    collect(model.triggers);
    collect(model.conditions);
    collect(model.steps);

    const stem = type.includes('.') ? type.slice(type.indexOf('.') + 1) : type;

    let key = stem;

    while (taken.includes(key)) {
        nextKey += 1;
        key = `${stem}-${nextKey}`;
    }

    return key;
};

/*
 * The wired editor's domain state (D-W16): the vocabulary the forms are rendered from,
 * the room's program list, the one program open for editing, and everything the room
 * answered about it. Two scopes, because the two halves have two lifetimes — a vocabulary
 * belongs to the server and survives a room change, programs belong to the room.
 *
 * Nothing here renders and nothing here listens: wired.handler writes these fields from
 * the wire, views read them, and every composer leaves from an action below.
 */
export class WiredState {
    /** the vocabulary as the server published it, or undefined until it lands */
    vocabulary: WiredVocabulary | undefined = $state.raw(undefined);
    /** what to quote on the next request so the server can answer with nothing */
    vocabularyHash = $state(0);

    programs: WiredProgramRow[] = $state.raw([]);
    hasListed = $state(false);

    open: WiredOpenProgram | undefined = $state.raw(undefined);

    /** whatever the room refused about the open program, from a load or a save */
    refusals: WiredRefusal[] = $state.raw([]);
    saveState: WiredSaveState = $state('idle');
    /** the result of the last save, so the strip can name a conflict or a denial */
    saveResult: WiredSaveResult | undefined = $state.raw(undefined);

    variables: WiredVariableRow[] = $state.raw([]);
    status: WiredRuntimeStatus | undefined = $state.raw(undefined);

    /**
     * Somebody else saved the open program. Kept rather than applied: overwriting an
     * author's unsaved work is exactly what the version check exists to prevent (D-W19).
     */
    changedBy: string | undefined = $state.raw(undefined);

    constructor() {
        connectionScope.onReset(() => {
            this.vocabulary = undefined;
            this.vocabularyHash = 0;
        });

        roomScope.onReset(() => this.resetRoom());
    }

    get isPicking(): boolean {
        return roomPick.isPicking;
    }

    nodeType(type: string): WiredNodeType | undefined {
        return this.vocabulary?.nodes.find(node => node.type === type);
    }

    /** Node types of one kind, for the "add a step" menus. */
    nodeTypesOfKind(kind: WiredNodeType['kind']): WiredNodeType[] {
        return (this.vocabulary?.nodes ?? []).filter(node => node.kind === kind);
    }

    // ---- what the handler writes ----

    setVocabulary(hash: number, json: string): void {
        this.vocabularyHash = hash;

        // an empty document is the server agreeing with the hash we quoted
        if (!json) return;

        this.vocabulary = parseVocabulary(json);
    }

    setPrograms(programs: WiredProgramRow[]): void {
        this.programs = programs;
        this.hasListed = true;

        // a program deleted elsewhere cannot stay open over a list that no longer has it
        const open = this.open;

        if (open && open.id > 0 && !programs.some(row => row.id === open.id)) {
            this.open = undefined;
            this.refusals = [];
        }
    }

    setProgram(
        id: number,
        version: number,
        documentJson: string,
        refusals: WiredRefusal[],
    ): void {
        const document = parseDocument(documentJson);
        const projection = document ? projectProgram(document) : undefined;

        this.open = {
            id,
            version,
            model: projection?.ok === true ? projection.model : undefined,
            rawDocument: documentJson,
            projectionRefusal:
                projection === undefined
                    ? 'the document is not JSON'
                    : projection.ok
                      ? undefined
                      : projection.reason,
            dirty: false,
        };

        this.refusals = refusals;
        this.saveState = 'idle';
        this.saveResult = undefined;
        this.changedBy = undefined;
    }

    setSaveResult(
        programId: number,
        version: number,
        result: WiredSaveResult,
        refusals: WiredRefusal[],
    ): void {
        this.saveResult = result;
        this.saveState = isRejection(result) ? 'rejected' : 'saved';
        this.refusals = refusals;

        const open = this.open;

        if (!open) return;

        // the answer carries the row's version whatever the outcome — quoting it is what
        // makes the next save a legal one rather than a second conflict
        this.open = {
            ...open,
            id: programId > 0 ? programId : open.id,
            version,
            dirty: isRejection(result),
        };

        if (!isRejection(result)) this.changedBy = undefined;
    }

    setProgramChanged(programId: number, version: number, byName: string): void {
        const open = this.open;

        if (!open || open.id !== programId) return;
        if (version <= open.version) return;

        this.changedBy = byName;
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

    /** A program that exists only here until its first save lands. */
    createProgram(name: string): void {
        this.open = {
            id: 0,
            version: 0,
            model: { name, triggers: [], conditions: [], steps: [] },
            rawDocument: '',
            projectionRefusal: undefined,
            dirty: true,
        };

        this.refusals = [];
        this.saveState = 'idle';
        this.saveResult = undefined;
        this.changedBy = undefined;
    }

    closeProgram(): void {
        this.open = undefined;
        this.refusals = [];
        this.saveState = 'idle';
        this.saveResult = undefined;
        this.changedBy = undefined;
    }

    save(): void {
        const open = this.open;

        if (!open?.model) return;

        this.saveState = 'saving';
        this.saveResult = undefined;

        socket.send(
            new WiredSaveProgramComposer({
                programId: open.id,
                expectedVersion: open.version,
                documentJson: serializeProgram(open.model),
            }),
        );
    }

    setEnabled(programId: number, enabled: boolean): void {
        socket.send(new WiredSetProgramEnabledComposer({ programId, enabled }));
    }

    deleteProgram(programId: number): void {
        socket.send(new WiredDeleteProgramComposer({ programId }));

        if (this.open?.id === programId) this.closeProgram();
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

    // ---- editing the open program ----

    /** Every edit runs through here, so "dirty" cannot be forgotten at one call site. */
    edit(change: (model: WiredProgramModel) => void): void {
        const open = this.open;

        if (!open?.model) return;

        change(open.model);

        this.open = { ...open, dirty: true };
    }

    rename(name: string): void {
        this.edit(model => {
            model.name = name;
        });
    }

    addStep(nodeType: WiredNodeType, into: 'triggers' | 'conditions' | 'steps'): void {
        this.edit(model => {
            const step: WiredStep = {
                key: freshKey(model, nodeType.type),
                type: nodeType.type,
                override: false,
                config: defaultConfig(nodeType),
                nextPort: nodeType.ports.includes('true')
                    ? 'true'
                    : nodeType.ports.includes('done')
                      ? 'done'
                      : 'next',
                branchPort: undefined,
                branch: [],
            };

            model[into] = [...model[into], step];
        });
    }

    removeStep(key: string): void {
        const without = (steps: WiredStep[]): WiredStep[] =>
            steps
                .filter(step => step.key !== key)
                .map(step => ({ ...step, branch: without(step.branch) }));

        this.edit(model => {
            model.triggers = without(model.triggers);
            model.conditions = without(model.conditions);
            model.steps = without(model.steps);
        });
    }

    /** Moves a step one place up or down within the list it is in. */
    moveStep(key: string, delta: number): void {
        const shift = (steps: WiredStep[]): WiredStep[] => {
            const index = steps.findIndex(step => step.key === key);

            if (index < 0) {
                return steps.map(step => ({ ...step, branch: shift(step.branch) }));
            }

            const target = index + delta;

            if (target < 0 || target >= steps.length) return steps;

            const moved = [...steps];

            moved.splice(target, 0, ...moved.splice(index, 1));

            return moved;
        };

        this.edit(model => {
            model.conditions = shift(model.conditions);
            model.steps = shift(model.steps);
        });
    }

    setConfigValue(key: string, field: string, value: unknown): void {
        const write = (steps: WiredStep[]): void => {
            for (const step of steps) {
                if (step.key === key) step.config[field] = value;

                write(step.branch);
            }
        };

        this.edit(model => {
            write(model.triggers);
            write(model.conditions);
            write(model.steps);
        });
    }

    /**
     * Asks the room to point at something and writes the answer into one config field.
     * The pick resolves when the author commits or cancels; a cancel writes nothing, so
     * an aborted pick leaves the field exactly as it was.
     */
    async pickInto(
        stepKey: string,
        field: string,
        mode: RoomPickMode,
        prompt: string,
        single: boolean,
    ): Promise<void> {
        const stage = room.stage;

        if (!stage) return;

        const result = await roomPick.start(stage, mode, prompt);

        // the room may have changed under the pick; the open program is the epoch here
        if (!result || !this.open) return;

        const picked = pickValue(result);

        this.setConfigValue(stepKey, field, single ? picked[0] : picked);
    }

    cancelPick(): void {
        roomPick.cancel();
    }

    commitPick(): void {
        roomPick.commit();
    }

    private resetRoom(): void {
        this.programs = [];
        this.hasListed = false;
        this.open = undefined;
        this.refusals = [];
        this.saveState = 'idle';
        this.saveResult = undefined;
        this.variables = [];
        this.status = undefined;
        this.changedBy = undefined;
    }
}

/** What a pick writes into a config field: persistent ids, plus the placement a snapshot needs. */
const pickValue = (result: RoomPickResult): unknown[] => {
    switch (result.mode) {
        case 'furni':
            return result.furni.map(pick => ({
                furniId: pick.furniId,
                x: pick.x,
                y: pick.y,
                z: pick.z,
                rotation: pick.rotation,
            }));
        case 'player':
            return result.players.map(pick => pick.playerId);
        case 'tile':
            return result.tiles.map(tile => ({ x: tile.x, y: tile.y }));
    }
};

export const wired = new WiredState();
