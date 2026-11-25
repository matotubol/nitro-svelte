const allowedName = /^[a-zA-Z0-9ÅÄÖåäöŞÇÜĞşçıüğ_\-=?!@:.,;]+$/;
const smallPunctuation = /^[.,:]$/;
const lookalikes = new Map(
    ['0OoÖö', '1lI!', '.,', ';:', 'AÅÄaåä', 'CÇcç', 'GĞgğ', 'SŞsş', 'UÜuü'].flatMap(
        group => [...group].map(character => [character, group] as const),
    ),
);

function resembles(name: string, candidate: string): boolean {
    if (name === candidate || !allowedName.test(name) || !allowedName.test(candidate))
        return false;

    const visited = new Set<string>();
    const walk = (
        left: number,
        right: number,
        caseChanges: number,
        punctuation: number,
    ): boolean => {
        if (caseChanges > 2 || punctuation > 2) return false;
        if (left === name.length && right === candidate.length) return true;

        const key = `${left}:${right}:${caseChanges}:${punctuation}`;
        if (visited.has(key)) return false;
        visited.add(key);

        const a = name[left];
        const b = candidate[right];

        if (a && b) {
            if (a === b && walk(left + 1, right + 1, caseChanges, punctuation))
                return true;
            const caseOnly =
                a !== b &&
                a.toLowerCase() === b.toLowerCase() &&
                a.toUpperCase() === b.toUpperCase();
            if (caseOnly && walk(left + 1, right + 1, caseChanges + 1, punctuation))
                return true;
            const group = lookalikes.get(a);
            if (
                !caseOnly &&
                group &&
                group === lookalikes.get(b) &&
                walk(left + 1, right + 1, caseChanges, punctuation)
            )
                return true;
        }

        return (
            (!!a &&
                smallPunctuation.test(a) &&
                walk(left + 1, right, caseChanges, punctuation + 1)) ||
            (!!b &&
                smallPunctuation.test(b) &&
                walk(left, right + 1, caseChanges, punctuation + 1))
        );
    };

    return walk(0, 0, 0, 0);
}

/** Use the original lookalike, case and punctuation allowances on display names only. */
export const matchingTradeNames = (
    name: string,
    candidates: readonly string[],
): string[] => [...new Set(candidates)].filter(candidate => resembles(name, candidate));
