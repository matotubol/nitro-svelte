import type { RoomPickMode, RoomPickResult } from '#base/core/room/roomPick.state.svelte';

import type { WiredSubjectForm } from './wiredVocabulary';

/*
 * A Subject field's value (D-E28): what an effect or a check acts on, either read off the
 * frame as a binding or picked in the room. The JSON is an object with exactly one key
 * naming the form — `{"binding":"$actor"}`, `{"furni":[…]}`, `{"tile":{x,y}}`,
 * `{"tiles":[…]}`, `{"players":[…]}`, `{"definition":id}` — and a bare string is the
 * binding form as older documents wrote it. This file reads and writes that shape and
 * says what a pick in the room becomes; nothing here renders.
 */

export type WiredTileValue = { readonly x: number; readonly y: number };

export type WiredSubject =
    | { readonly form: 'binding'; readonly name: string }
    | { readonly form: 'furni'; readonly members: readonly unknown[] }
    | { readonly form: 'tile'; readonly tile: WiredTileValue }
    | { readonly form: 'tiles'; readonly tiles: readonly WiredTileValue[] }
    | { readonly form: 'players'; readonly players: readonly number[] }
    | { readonly form: 'definition'; readonly definition: number };

/** The forms that are answered by pointing at the room, in the order the buttons show them. */
export const SUBJECT_PICK_FORMS: readonly Exclude<WiredSubjectForm, 'binding'>[] = ['furni', 'tile', 'tiles', 'players', 'definition'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isTile = (value: unknown): value is WiredTileValue =>
    isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number';

/** The value as a subject, or undefined when it is nothing this editor can read. */
export const readSubject = (value: unknown): WiredSubject | undefined => {
    if (typeof value === 'string') return value.length > 0 ? { form: 'binding', name: value } : undefined;
    if (!isRecord(value)) return undefined;

    if (typeof value.binding === 'string') return { form: 'binding', name: value.binding };
    if (Array.isArray(value.furni)) return { form: 'furni', members: value.furni };
    if (isTile(value.tile)) return { form: 'tile', tile: { x: value.tile.x, y: value.tile.y } };
    if (Array.isArray(value.tiles)) return { form: 'tiles', tiles: value.tiles.filter(isTile) };
    if (Array.isArray(value.players)) {
        return { form: 'players', players: value.players.filter((player): player is number => typeof player === 'number') };
    }
    if (typeof value.definition === 'number') return { form: 'definition', definition: value.definition };

    return undefined;
};

/** The JSON the document stores for a subject. */
export const writeSubject = (subject: WiredSubject): Record<string, unknown> => {
    switch (subject.form) {
        case 'binding':
            return { binding: subject.name };
        case 'furni':
            return { furni: [...subject.members] };
        case 'tile':
            return { tile: subject.tile };
        case 'tiles':
            return { tiles: [...subject.tiles] };
        case 'players':
            return { players: [...subject.players] };
        case 'definition':
            return { definition: subject.definition };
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
        case 'tile':
            return [subject.tile];
        case 'tiles':
            return subject.tiles;
        case 'players':
            return subject.players;
        case 'definition':
            return [subject.definition];
    }
};

/** The subject with one member taken out; a single-member form empties to undefined. */
export const withoutMember = (subject: WiredSubject, index: number): WiredSubject | undefined => {
    switch (subject.form) {
        case 'furni':
            return { form: 'furni', members: subject.members.filter((_, position) => position !== index) };
        case 'tiles':
            return { form: 'tiles', tiles: subject.tiles.filter((_, position) => position !== index) };
        case 'players':
            return { form: 'players', players: subject.players.filter((_, position) => position !== index) };
        default:
            return undefined;
    }
};

/** Which of the room's three pick modes a form asks for, and whether it takes one answer. */
export const pickOfForm = (form: Exclude<WiredSubjectForm, 'binding'>): { mode: RoomPickMode; single: boolean } => {
    switch (form) {
        case 'furni':
            return { mode: 'furni', single: false };
        case 'definition':
            return { mode: 'furni', single: true };
        case 'tile':
            return { mode: 'tile', single: true };
        case 'tiles':
            return { mode: 'tile', single: false };
        case 'players':
            return { mode: 'player', single: false };
    }
};

/**
 * What a room pick becomes in the field: persistent ids, plus the placement and type a
 * snapshot needs so the editor can name the list without the room (D-W21).
 */
export const subjectFromPick = (form: Exclude<WiredSubjectForm, 'binding'>, result: RoomPickResult): WiredSubject | undefined => {
    switch (form) {
        case 'furni':
            return {
                form,
                members: result.furni.map(pick => ({
                    furniId: pick.furniId,
                    x: pick.x,
                    y: pick.y,
                    z: pick.z,
                    rotation: pick.rotation,
                    definitionId: pick.definitionId,
                })),
            };
        case 'definition':
            return result.furni.length > 0 ? { form, definition: result.furni[0].definitionId } : undefined;
        case 'tile':
            return result.tiles.length > 0 ? { form, tile: { x: result.tiles[0].x, y: result.tiles[0].y } } : undefined;
        case 'tiles':
            return { form, tiles: result.tiles.map(tile => ({ x: tile.x, y: tile.y })) };
        case 'players':
            return { form, players: result.players.map(pick => pick.playerId) };
    }
};
