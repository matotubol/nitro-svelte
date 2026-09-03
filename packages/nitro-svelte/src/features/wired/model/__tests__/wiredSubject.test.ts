import { describe, expect, it } from 'vitest';

import { isSubjectEmpty, readSubject, subjectFromPick, subjectMembers, withoutMember, writeSubject } from '../wiredSubject';

describe('readSubject', () => {
    it('reads every form, a bare string as the binding form, and nothing else', () => {
        expect(readSubject('$actor')).toEqual({ form: 'binding', name: '$actor' });
        expect(readSubject({ binding: '$exits' })).toEqual({ form: 'binding', name: '$exits' });
        expect(readSubject({ furni: [{ furniId: 1 }] })).toEqual({ form: 'furni', members: [{ furniId: 1 }] });
        expect(readSubject({ tile: { x: 1, y: 2 } })).toEqual({ form: 'tile', tile: { x: 1, y: 2 } });
        expect(readSubject({ tiles: [{ x: 1, y: 2 }, 'junk'] })).toEqual({ form: 'tiles', tiles: [{ x: 1, y: 2 }] });
        expect(readSubject({ players: [7, 'x'] })).toEqual({ form: 'players', players: [7] });
        expect(readSubject({ definition: 42 })).toEqual({ form: 'definition', definition: 42 });
        expect(readSubject('')).toBeUndefined();
        expect(readSubject({ tile: 'nope' })).toBeUndefined();
        expect(readSubject(5)).toBeUndefined();
    });

    it('writes each form back as the one-key object the server reads', () => {
        const forms = [
            { binding: '$actor' },
            { furni: [{ furniId: 1 }] },
            { tile: { x: 1, y: 2 } },
            { tiles: [{ x: 1, y: 2 }] },
            { players: [7] },
            { definition: 42 },
        ];

        for (const form of forms) {
            const subject = readSubject(form);

            expect(subject && writeSubject(subject)).toEqual(form);
        }
    });

    it('knows an empty subject and lists the members a chip row shows', () => {
        expect(isSubjectEmpty(readSubject({ furni: [] }))).toBe(true);
        expect(isSubjectEmpty(readSubject({ players: [] }))).toBe(true);
        expect(isSubjectEmpty(readSubject({ tile: { x: 0, y: 0 } }))).toBe(false);
        expect(isSubjectEmpty(undefined)).toBe(true);

        const tiles = readSubject({ tiles: [{ x: 1, y: 2 }, { x: 3, y: 4 }] });

        expect(tiles && subjectMembers(tiles)).toEqual([{ x: 1, y: 2 }, { x: 3, y: 4 }]);
        expect(tiles && withoutMember(tiles, 0)).toEqual({ form: 'tiles', tiles: [{ x: 3, y: 4 }] });

        const tile = readSubject({ tile: { x: 1, y: 2 } });

        expect(tile && withoutMember(tile, 0)).toBeUndefined();
    });
});

describe('subjectFromPick', () => {
    const furni = { furniId: 9, x: 1, y: 2, z: 0.5, rotation: 2, definitionId: 77, category: 0 };
    const result = {
        mode: 'furni' as const,
        furni: [furni],
        players: [{ playerId: 5, name: 'Ann', objectId: 12 }],
        tiles: [{ x: 3, y: 4 }, { x: 5, y: 6 }],
    };

    it('keeps the snapshot a furni chip needs, the type alone for a kind, ids for players, coordinates for tiles', () => {
        expect(subjectFromPick('furni', result)).toEqual({
            form: 'furni',
            members: [{ furniId: 9, x: 1, y: 2, z: 0.5, rotation: 2, definitionId: 77 }],
        });
        expect(subjectFromPick('definition', result)).toEqual({ form: 'definition', definition: 77 });
        expect(subjectFromPick('players', result)).toEqual({ form: 'players', players: [5] });
        expect(subjectFromPick('tile', result)).toEqual({ form: 'tile', tile: { x: 3, y: 4 } });
        expect(subjectFromPick('tiles', result)).toEqual({ form: 'tiles', tiles: [{ x: 3, y: 4 }, { x: 5, y: 6 }] });
        expect(subjectFromPick('tile', { ...result, tiles: [] })).toBeUndefined();
    });
});
