import type {
    RoomFurniPick,
    RoomPickClick,
    RoomPickField,
    RoomPickForm,
    RoomTilePick,
} from '#base/features/room/api';

import { readSubject, writeSubject } from './wiredSubject';
import type { WiredField } from './wiredVocabulary';

/*
 * A dialog's fields as the room sees them (D-E40): which of them are answered by pointing
 * at the room, what each may take, what each holds, and what one click makes of a value.
 * Pure and rune-free — the state hands the room a picture built from these and applies a
 * click through them. A Subject field takes the forms the schema lists (D-E37); the older
 * pick kinds take the one form their kind names.
 */

/** A member as the document stores it: the snapshot a pick took, or an id alone. */
type StoredFurni = { readonly furniId: number } & Record<string, unknown>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isStoredFurni = (value: unknown): value is StoredFurni =>
    isRecord(value) && typeof value.furniId === 'number';

const isTile = (value: unknown): value is RoomTilePick =>
    isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number';

/** The snapshot the document keeps for a picked piece: what the editor names it by and what a reset puts back (D-E36). */
export const snapshotOf = (pick: RoomFurniPick): StoredFurni => ({
    furniId: pick.furniId,
    x: pick.x,
    y: pick.y,
    z: pick.z,
    rotation: pick.rotation,
    definitionId: pick.definitionId,
    state: pick.state,
});

/** Which forms a click may put into the field; empty for a field the room cannot answer. */
export const pickFormsOf = (field: WiredField): RoomPickForm[] => {
    switch (field.kind) {
        case 'Subject': {
            const forms: RoomPickForm[] = [];

            for (const form of field.subjectForms) {
                if (form === 'furni') forms.push('furni');
                if (form === 'tiles') forms.push('tile');
                if (form === 'definition') forms.push('definition');
            }

            return forms;
        }
        case 'Furni':
        case 'FurniPicks':
            return ['furni'];
        case 'FurniDefinition':
            return ['definition'];
        case 'TileSet':
            return ['tile'];
        default:
            return [];
    }
};

/** Whether the field holds one thing, so the next click replaces rather than collects. */
export const holdsOne = (field: WiredField): boolean =>
    field.kind === 'Furni' || field.kind === 'FurniDefinition';

const sameTile = (left: RoomTilePick, right: RoomTilePick): boolean =>
    left.x === right.x && left.y === right.y;

const toggleFurni = (members: readonly unknown[], pick: RoomFurniPick): unknown[] =>
    members.some(member => isStoredFurni(member) && member.furniId === pick.furniId)
        ? members.filter(
              member => !(isStoredFurni(member) && member.furniId === pick.furniId),
          )
        : [...members, snapshotOf(pick)];

const toggleTile = (
    tiles: readonly RoomTilePick[],
    tile: RoomTilePick,
): RoomTilePick[] =>
    tiles.some(candidate => sameTile(candidate, tile))
        ? tiles.filter(candidate => !sameTile(candidate, tile))
        : [...tiles, tile];

/** The field as the room lights it: its id, the forms a click may take, and what it holds now. */
export const pickFieldOf = (
    field: WiredField,
    value: unknown,
): RoomPickField | undefined => {
    const forms = pickFormsOf(field);

    if (forms.length === 0) return undefined;

    const base: RoomPickField = {
        id: field.name,
        forms,
        furni: [],
        tiles: [],
        definition: undefined,
    };

    switch (field.kind) {
        case 'Subject': {
            const subject = readSubject(value);

            switch (subject?.form) {
                case 'furni':
                    return {
                        ...base,
                        furni: subject.members
                            .filter(isStoredFurni)
                            .map(member => ({ furniId: member.furniId })),
                    };
                case 'tiles':
                    return { ...base, tiles: subject.tiles };
                case 'definition':
                    return { ...base, definition: subject.definition };
                default:
                    return base;
            }
        }
        case 'Furni':
            return typeof value === 'number'
                ? { ...base, furni: [{ furniId: value }] }
                : base;
        case 'FurniPicks':
            return Array.isArray(value)
                ? {
                      ...base,
                      furni: value
                          .filter(isStoredFurni)
                          .map(member => ({ furniId: member.furniId })),
                  }
                : base;
        case 'FurniDefinition':
            return typeof value === 'number' ? { ...base, definition: value } : base;
        case 'TileSet':
            return Array.isArray(value)
                ? { ...base, tiles: value.filter(isTile) }
                : base;
        default:
            return undefined;
    }
};

/**
 * The field's value after one room click: a member toggled in or out where the field
 * collects, replaced where it holds one, and the form switched when the click is of
 * another form than the value holds — the click decides the form (D-E37).
 */
export const valueAfterClick = (
    field: WiredField,
    value: unknown,
    click: RoomPickClick,
): unknown => {
    if (!pickFormsOf(field).includes(click.form)) return value;

    switch (field.kind) {
        case 'Subject': {
            const subject = readSubject(value);

            switch (click.form) {
                case 'furni': {
                    const members = subject?.form === 'furni' ? subject.members : [];

                    return writeSubject({
                        form: 'furni',
                        members: toggleFurni(members, click.pick),
                    });
                }
                case 'tile': {
                    const tiles = subject?.form === 'tiles' ? subject.tiles : [];

                    return writeSubject({
                        form: 'tiles',
                        tiles: toggleTile(tiles, click.tile),
                    });
                }
                case 'definition':
                    return subject?.form === 'definition' &&
                        subject.definition === click.pick.definitionId
                        ? undefined
                        : writeSubject({
                              form: 'definition',
                              definition: click.pick.definitionId,
                          });
            }

            return value;
        }
        case 'Furni':
            return click.form === 'furni'
                ? value === click.pick.furniId
                    ? undefined
                    : click.pick.furniId
                : value;
        case 'FurniPicks':
            return click.form === 'furni'
                ? toggleFurni(Array.isArray(value) ? value : [], click.pick)
                : value;
        case 'FurniDefinition':
            return click.form === 'definition'
                ? value === click.pick.definitionId
                    ? undefined
                    : click.pick.definitionId
                : value;
        case 'TileSet':
            return click.form === 'tile'
                ? toggleTile(
                      Array.isArray(value) ? value.filter(isTile) : [],
                      click.tile,
                  )
                : value;
        default:
            return value;
    }
};

/**
 * A Subject field that takes a piece or its kind, read the other way: the pieces picked
 * become their kind, and a kind picked goes back to nothing, so the author can point again.
 */
export const asEveryOfKind = (value: unknown, every: boolean): unknown => {
    const subject = readSubject(value);

    if (every) {
        const first =
            subject?.form === 'furni' ? subject.members.find(isStoredFurni) : undefined;
        const definition =
            first && typeof first.definitionId === 'number'
                ? first.definitionId
                : undefined;

        return definition === undefined
            ? value
            : writeSubject({ form: 'definition', definition });
    }

    return subject?.form === 'definition' ? undefined : value;
};
