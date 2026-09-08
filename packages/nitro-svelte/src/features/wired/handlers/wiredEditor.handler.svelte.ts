import { WiredSubjectKind } from '@nitrodevco/nitro-api';
import {
    WiredProgramListMessage,
    WiredProgramMessage,
    WiredStatusMessage,
    WiredVariablesMessage,
    WiredVocabularyMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import type { WiredFurniValue, WiredRefusal } from '../wired.state.svelte';
import { wired } from '../wired.state.svelte';

/*
 * Everything the room answers a request with, for as long as the band is open. The two
 * packets that arrive UNASKED — a save's result and somebody else's save — live in
 * wiredChanges.handler, which the background registry keeps alive with the band shut.
 *
 * The wire is columns, not rows (a flat packet is one record); zipping them back into
 * records is this bridge's whole job, so no wire shape reaches the state.
 */

/** Two parallel string columns as the refusal records the editor shows. */
export const refusalsOf = (nodeKeys: string[], messages: string[]): WiredRefusal[] =>
    nodeKeys.map((nodeKey, index) => ({
        nodeKey,
        message: messages[index] ?? '',
    }));

export const wiredEditorHandler = (): void => {
    listen(WiredVocabularyMessage, data => {
        wired.setVocabulary(data.hash, data.json);
    });

    listen(WiredProgramListMessage, data => {
        wired.setPrograms(
            data.ids.map((id, index) => ({
                id,
                name: data.names[index] ?? '',
                enabled: data.enabled[index] ?? false,
                version: data.versions[index] ?? 0,
                origin: data.origins[index] ?? 0,
                nodeCount: data.nodeCounts[index] ?? 0,
                state: data.states[index] ?? 0,
            })),
            data.denied,
        );
    });

    listen(WiredProgramMessage, data => {
        wired.setProgram(
            data.programId,
            data.version,
            data.documentJson,
            refusalsOf(data.refusalNodeKeys, data.refusalMessages),
        );
    });

    listen(WiredVariablesMessage, data => {
        // the live values are their own columns and cover only the names that hold one:
        // the room's own go beside their definition, a piece's go to the roles list. Plain
        // records, because nothing reactive ever reads these lookups
        const roomValueByName: Record<string, string | undefined> = {};
        const furniValues: WiredFurniValue[] = [];

        data.valueNames.forEach((name, index) => {
            const kind = data.valueSubjectKinds[index] ?? WiredSubjectKind.None;
            const valueJson = data.values[index] ?? '';

            if (kind === WiredSubjectKind.Furni)
                furniValues.push({
                    name,
                    furniId: data.valueSubjectIds[index] ?? 0,
                    valueJson,
                });
            else if (kind === WiredSubjectKind.None) roomValueByName[name] = valueJson;
        });

        wired.setVariables(
            data.names.map((name, index) => ({
                name,
                displayName: data.displayNames[index] ?? name,
                scope: data.scopes[index] ?? 0,
                valueType: data.valueTypes[index] ?? 0,
                persistent: data.persistent[index] ?? false,
                defaultJson: data.defaults[index] ?? '',
                valueJson: roomValueByName[name],
            })),
            furniValues,
        );
    });

    listen(WiredStatusMessage, data => {
        wired.setStatus({
            queuedEvents: data.queuedEvents,
            liveJobs: data.liveJobs,
            firingsRun: data.firingsRun,
            firingsRefused: data.firingsRefused,
            breakerSkips: data.breakerSkips,
            breakersOpened: data.breakersOpened,
            programs: data.names.map((name, index) => ({
                name,
                origin: data.origins[index] ?? 0,
                breakerOpen: data.breakerOpen[index] ?? false,
                openForTicks: data.openForTicks[index] ?? 0,
                breakerTrips: data.breakerTrips[index] ?? 0,
                lastStruckBy: data.lastStruckBy[index] ?? 0,
                schedule: data.schedules[index] ?? '',
            })),
        });
    });
};
