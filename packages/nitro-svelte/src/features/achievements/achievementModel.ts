import type { AchievementData } from '@nitrodevco/nitro-packets';

export const earnedLevels = (entry: AchievementData): number =>
    entry.level - (entry.finalLevel ? 0 : 1);

export function groupAchievements(
    entries: readonly AchievementData[],
): Map<string, AchievementData[]> {
    const groups = new Map<string, AchievementData[]>();
    for (const entry of entries) {
        if (!entry.category || entry.state === 0) continue;
        const category = entry.state === 2 ? 'archive' : entry.category;
        const group = groups.get(category);
        if (group) group.push(entry);
        else groups.set(category, [entry]);
    }
    if (groups.size > 0) {
        // The reference keeps Archive visible, with a slot reserved for room-controlled achievements.
        for (const tail of ['misc', 'archive', 'wired_games']) {
            const items = groups.get(tail);
            if (items || tail === 'archive' || tail === 'wired_games') {
                groups.delete(tail);
                groups.set(tail, items ?? []);
            }
        }
    }
    return groups;
}

/** Row-major hotel categories, with Archive pinned to the last cell of the last complete row. */
export function categoryTiles(
    groups: ReadonlyMap<string, readonly AchievementData[]>,
): (string | undefined)[] {
    const visible = [...groups.keys()].filter(
        code => code !== 'archive' && code !== 'wired_games' && code !== 'new',
    );
    const length = Math.max(9, Math.ceil((visible.length + 1) / 3) * 3);
    return Array.from({ length }, (_, index) =>
        index === length - 1 ? 'archive' : visible[index],
    );
}

export function completion(entries: readonly AchievementData[]) {
    return entries.reduce(
        (total, entry) => ({
            earned: total.earned + earnedLevels(entry),
            levels: total.levels + entry.levelCount,
        }),
        { earned: 0, levels: 0 },
    );
}

// Only for the classic client's level-specific image/text lookup. Ownership and level always come from the server.
export function badgePresentation(entry: AchievementData) {
    const suffix = String(entry.level);
    const numbered = entry.levelCount > 1 && entry.badgeCode.endsWith(suffix);
    const base = numbered ? entry.badgeCode.slice(0, -suffix.length) : entry.badgeCode;
    return {
        base,
        code: numbered ? base + Math.max(1, earnedLevels(entry)) : entry.badgeCode,
    };
}
