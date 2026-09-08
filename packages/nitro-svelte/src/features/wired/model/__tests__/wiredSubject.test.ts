import { describe, expect, it } from 'vitest';

import {
    isSubjectEmpty,
    readSubject,
    subjectMembers,
    withoutMember,
    writeSubject,
} from '../wiredSubject';

describe('readSubject', () => {
    it('reads every form, a bare string as the binding form, one old-style tile as tiles, and nothing else', () => {
        expect(readSubject('$actor')).toEqual({ form: 'binding', name: '$actor' });
        expect(readSubject({ binding: '$exits' })).toEqual({
            form: 'binding',
            name: '$exits',
        });
        expect(readSubject({ furni: [{ furniId: 1 }] })).toEqual({
            form: 'furni',
            members: [{ furniId: 1 }],
        });
        expect(readSubject({ tile: { x: 1, y: 2 } })).toEqual({
            form: 'tiles',
            tiles: [{ x: 1, y: 2 }],
        });
        expect(readSubject({ tiles: [{ x: 1, y: 2 }, 'junk'] })).toEqual({
            form: 'tiles',
            tiles: [{ x: 1, y: 2 }],
        });
        expect(readSubject({ definition: 42 })).toEqual({
            form: 'definition',
            definition: 42,
        });
        expect(readSubject({ players: [7, 'x'] })).toEqual({
            form: 'players',
            players: [7],
        });
        expect(readSubject('')).toBeUndefined();
        expect(readSubject({ tile: 'nope' })).toBeUndefined();
        expect(readSubject(5)).toBeUndefined();
    });

    it('writes each form back as the one-key object the server reads, and one tile as tiles', () => {
        const forms = [
            { binding: '$actor' },
            { furni: [{ furniId: 1 }] },
            { tiles: [{ x: 1, y: 2 }] },
            { definition: 42 },
            { players: [7] },
        ];

        for (const form of forms) {
            const subject = readSubject(form);

            expect(subject && writeSubject(subject)).toEqual(form);
        }

        const tile = readSubject({ tile: { x: 1, y: 2 } });

        expect(tile && writeSubject(tile)).toEqual({ tiles: [{ x: 1, y: 2 }] });
    });

    it('knows an empty subject and lists the members a chip row shows', () => {
        expect(isSubjectEmpty(readSubject({ furni: [] }))).toBe(true);
        expect(isSubjectEmpty(readSubject({ tiles: [] }))).toBe(true);
        expect(isSubjectEmpty(readSubject({ definition: 3 }))).toBe(false);
        expect(isSubjectEmpty(undefined)).toBe(true);

        const tiles = readSubject({
            tiles: [
                { x: 1, y: 2 },
                { x: 3, y: 4 },
            ],
        });

        expect(tiles && subjectMembers(tiles)).toEqual([
            { x: 1, y: 2 },
            { x: 3, y: 4 },
        ]);
        expect(tiles && withoutMember(tiles, 0)).toEqual({
            form: 'tiles',
            tiles: [{ x: 3, y: 4 }],
        });

        const kind = readSubject({ definition: 42 });

        expect(kind && subjectMembers(kind)).toEqual([42]);
        expect(kind && withoutMember(kind, 0)).toBeUndefined();
    });
});
