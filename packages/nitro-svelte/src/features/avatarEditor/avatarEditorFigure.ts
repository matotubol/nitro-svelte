import {
    AvatarGenderType,
    type IFigureData,
    type IFigureDataSet,
    type IFigureDataSetType,
} from '@nitrodevco/nitro-api';

export type AvatarEditorFigure = Partial<
    Record<string, { id: number; colors: number[] }>
>;
export type AvatarEditorOutfit = { figure: string; gender: AvatarGenderType };
export type AvatarEditorNft = AvatarEditorOutfit & {
    id: string;
    tokenId: string;
    contractKey: string;
};
export type AvatarEditorEffect = {
    id: number;
    subType: number;
    duration: number;
    inactiveCount: number;
    secondsLeft: number;
    isPermanent: boolean;
    receivedAt: number;
};

export const editorGender = (value: string): AvatarGenderType =>
    value.toUpperCase() === 'F' ? AvatarGenderType.Female : AvatarGenderType.Male;

export function parseEditorFigure(figure: string): AvatarEditorFigure {
    const result: AvatarEditorFigure = {};
    for (const segment of figure.split('.')) {
        const [type, ...values] = segment.split('-');
        const [id, ...colors] = values.map(Number);
        if (
            /^[a-z]{2}$/.test(type) &&
            Number.isInteger(id) &&
            id >= 0 &&
            colors.every(Number.isInteger)
        )
            result[type] = { id, colors };
    }
    return result;
}

export const serializeEditorFigure = (parts: AvatarEditorFigure): string =>
    Object.entries(parts)
        .flatMap(([type, part]) =>
            part ? [[type, part.id, ...part.colors].join('-')] : [],
        )
        .join('.');

export const sameEditorFigure = (
    left: AvatarEditorFigure,
    right: AvatarEditorFigure,
): boolean =>
    Object.keys(left).length === Object.keys(right).length &&
    Object.entries(left).every(([type, part]) => {
        const other = right[type];
        return (
            part?.id === other?.id &&
            (part?.colors.join('-') ?? '') === (other?.colors.join('-') ?? '')
        );
    });

export function mandatoryEditorPart(
    type: IFigureDataSetType,
    gender: AvatarGenderType,
    club: number,
): boolean {
    return Boolean(
        gender === AvatarGenderType.Female
            ? club > 0
                ? type.mandatory_f_1
                : type.mandatory_f_0
            : club > 0
              ? type.mandatory_m_1
              : type.mandatory_m_0,
    );
}

export function editorSets(
    type: IFigureDataSetType | undefined,
    gender: AvatarGenderType,
    owned: readonly number[],
    club: number,
    dimmed = true,
    clubFirst = false,
): IFigureDataSet[] {
    // SetType.append replaces duplicate IDs before filtering; the final definition wins.
    const sets = new Map((type?.sets ?? []).map(set => [set.id, set]));
    return [...sets.values()]
        .filter(
            set =>
                set.selectable &&
                (!set.gender ||
                    set.gender === AvatarGenderType.Unisex ||
                    set.gender === gender) &&
                (!set.sellable || owned.includes(set.id)) &&
                (dimmed || (set.club ?? 0) <= club),
        )
        .sort(
            (a, b) =>
                Number(!!a.sellable) - Number(!!b.sellable) ||
                ((a.club ?? 0) - (b.club ?? 0) || a.id - b.id) * (clubFirst ? -1 : 1),
        );
}

export function editorColors(data: IFigureData, type: IFigureDataSetType | undefined) {
    const colors = new Map(
        (
            data.palettes?.find(palette => palette.id === type?.paletteId)?.colors ?? []
        ).map(color => [color.id, color]),
    );
    return [...colors.values()]
        .filter(color => color.selectable)
        .sort(
            (a, b) => (a.club ?? 0) - (b.club ?? 0) || (a.index ?? 0) - (b.index ?? 0),
        );
}

export const editorColorLayers = (set: IFigureDataSet | undefined): number =>
    set?.colorable
        ? Math.max(
              1,
              ...(set.parts ?? [])
                  .filter(part => part.colorable)
                  .map(part => part.colorindex ?? 1),
          )
        : 0;

/** Preserve valid choices; replace mandatory gender/ownership/club failures with wearable defaults. */
export function normalizeEditorFigure(
    parts: AvatarEditorFigure,
    data: IFigureData,
    gender: AvatarGenderType,
    owned: readonly number[],
    club: number,
): AvatarEditorFigure {
    const result: AvatarEditorFigure = {};
    for (const type of data.setTypes ?? []) {
        const choices = editorSets(type, gender, owned, club, false);
        const previous = parts[type.type];
        const set =
            choices.find(candidate => candidate.id === previous?.id) ??
            (mandatoryEditorPart(type, gender, club)
                ? (choices.find(candidate => candidate.preselectable) ?? choices[0])
                : undefined);
        if (!set) continue;
        const palette = editorColors(data, type).filter(
            color => (color.club ?? 0) <= club,
        );
        const colors = Array.from(
            { length: editorColorLayers(set) },
            (_, layer) =>
                palette.find(color => color.id === previous?.colors[layer])?.id ??
                palette.at(0)?.id ??
                0,
        );
        result[type.type] = { id: set.id, colors };
    }
    return result;
}
