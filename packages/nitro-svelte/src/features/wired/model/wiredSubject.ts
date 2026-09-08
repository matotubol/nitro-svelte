import type { WiredSubjectForm } from './wiredVocabulary';

/*
 * A Subject field's value (D-E28): what an effect or a check acts on, either read off the
 * frame as a binding or picked in the room. The JSON is an object with exactly one key
 * naming the form — `{"binding":"$actor"}`, `{"furni":[…]}`, `{"tiles":[…]}`,
 * `{"definition":id}` — and a bare string is the binding form as older documents wrote
 * it. Two spellings older documents wrote are still read and never written (D-E37):
 * `{"tile":{x,y}}` is one tile, which is `tiles` with one member, and `{"players":[…]}`
 * names players nothing offers to pick any more, so it reads as what it is and the
 * field says so. This file reads and writes that shape; nothing here renders.
 */

export type WiredTileValue = { readonly x: number; readonly y: number };

export type WiredSubject =
    | { readonly form: 'binding'; readonly name: string }
    | { readonly form: 'furni'; readonly members: readonly unknown[] }
    | { readonly form: 'tiles'; readonly tiles: readonly WiredTileValue[] }
    | { readonly form: 'definition'; readonly definition: number }
    /** an older document's players pick; read so it can be shown, never offered, never written by a pick */
    | { readonly form: 'players'; readonly players: readonly number[] };

/** The forms that are answered by pointing at the room. */
export const SUBJECT_PICK_FORMS: readonly Exclude<WiredSubjectForm, 'binding'>[] = [
    'furni',
    'tiles',
    'definition',
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isTile = (value: unknown): value is WiredTileValue =>
    isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number';

/** The value as a subject, or undefined when it is nothing this editor can read. */
export const readSubject = (value: unknown): WiredSubject | undefined => {
    if (typeof value === 'string')
        return value.length > 0 ? { form: 'binding', name: value } : undefined;
    if (!isRecord(value)) return undefined;

    if (typeof value.binding === 'string')
        return { form: 'binding', name: value.binding };
    if (Array.isArray(value.furni)) return { form: 'furni', members: value.furni };
    if (isTile(value.tile))
        return { form: 'tiles', tiles: [{ x: value.tile.x, y: value.tile.y }] };
    if (Array.isArray(value.tiles))
        return { form: 'tiles', tiles: value.tiles.filter(isTile) };
    if (typeof value.definition === 'number')
        return { form: 'definition', definition: value.definition };
    if (Array.isArray(value.players)) {
        return {
            form: 'players',
            players: value.players.filter(
                (player): player is number => typeof player === 'number',
            ),
        };
    }

    return undefined;
};

/** The JSON the document stores for a subject. */
export const writeSubject = (subject: WiredSubject): Record<string, unknown> => {
    switch (subject.form) {
        case 'binding':
            return { binding: subject.name };
        case 'furni':
            return { furni: [...subject.members] };
        case 'tiles':
            return { tiles: [...subject.tiles] };
        case 'definition':
            return { definition: subject.definition };
        case 'players':
            return { players: [...subject.players] };
    }
};

/** A subject that names nothing: a pick with no members, a blank binding. */
export const isSubjectEmpty = (subject: WiredSubject | undefined): boolean => {
    if (!subject) return true;

    switch (subject.form) {
        case 'binding':
            return subject.name.length === 0;
        case 'furni':
            return subject.members.length === 0;
        case 'tiles':
            return subject.tiles.length === 0;
        case 'players':
            return subject.players.length === 0;
        default:
            return false;
    }
};

/** The members a pick form lists, one chip each; a binding has none. */
export const subjectMembers = (subject: WiredSubject): readonly unknown[] => {
    switch (subject.form) {
        case 'binding':
            return [];
        case 'furni':
            return subject.members;
        case 'tiles':
            return subject.tiles;
        case 'definition':
            return [subject.definition];
        case 'players':
            return subject.players;
    }
};

/** The subject with one member taken out; a single-member form empties to undefined. */
export const withoutMember = (
    subject: WiredSubject,
    index: number,
): WiredSubject | undefined => {
    switch (subject.form) {
        case 'furni':
            return {
                form: 'furni',
                members: subject.members.filter((_, position) => position !== index),
            };
        case 'tiles':
            return {
                form: 'tiles',
                tiles: subject.tiles.filter((_, position) => position !== index),
            };
        case 'players':
            return {
                form: 'players',
                players: subject.players.filter((_, position) => position !== index),
            };
        default:
            return undefined;
    }
};
