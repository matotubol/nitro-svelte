import {
    AvatarFigurePartType,
    AvatarGenderType,
    type IFigureDataSetType,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';
import {
    editorColors,
    editorSets,
    normalizeEditorFigure,
    parseEditorFigure,
} from '../avatarEditorFigure';

const type: IFigureDataSetType = {
    type: AvatarFigurePartType.Hair,
    paletteId: 1,
    mandatory_m_0: true,
    sets: [
        { id: 1, selectable: true, gender: AvatarGenderType.Male, colorable: true },
        { id: 3004, selectable: true, club: 0 },
        { id: 3004, selectable: true, club: 2, colorable: true },
        { id: 5, selectable: true, sellable: true },
    ],
};
describe('avatar editor figure catalogue', () => {
    it('uses the last duplicate set definition, like renderer SetType.append', () => {
        const sets = editorSets(type, AvatarGenderType.Male, [], 0);
        expect(sets.map(set => set.id)).toEqual([1, 3004]);
        expect(sets[1].club).toBe(2);
        expect(
            editorSets(type, AvatarGenderType.Male, [], 0, false).map(set => set.id),
        ).toEqual([1]);
    });
    it('deduplicates palette IDs before applying selection flags', () => {
        expect(
            editorColors(
                {
                    palettes: [
                        {
                            id: 1,
                            colors: [
                                { id: 7, selectable: true },
                                { id: 7, selectable: false },
                                { id: 8, selectable: true },
                            ],
                        },
                    ],
                },
                type,
            ).map(color => color.id),
        ).toEqual([8]);
    });
    it('hides unowned sellable sets and permits owned sets', () => {
        expect(
            editorSets(type, AvatarGenderType.Male, [5], 0).map(set => set.id),
        ).toContain(5);
        expect(
            editorSets(type, AvatarGenderType.Male, [], 0).map(set => set.id),
        ).not.toContain(5);
    });
    it('repairs mandatory restricted parts and colors without mutating the draft', () => {
        const parts = parseEditorFigure('hr-3004-999');
        const normalized = normalizeEditorFigure(
            parts,
            {
                setTypes: [type],
                palettes: [{ id: 1, colors: [{ id: 3, selectable: true, club: 0 }] }],
            },
            AvatarGenderType.Male,
            [],
            0,
        );
        expect(normalized.hr).toEqual({ id: 1, colors: [3] });
        expect(parts.hr).toEqual({ id: 3004, colors: [999] });
    });
});
