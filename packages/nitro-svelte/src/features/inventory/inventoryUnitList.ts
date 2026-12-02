export function mergeUnitUpdates<T extends { id: number }>(
    snapshot: readonly T[],
    updates: ReadonlyMap<number, T | null>,
): T[] {
    const result = new Map(snapshot.map(item => [item.id, item]));
    for (const [id, item] of updates) {
        if (item) result.set(id, item);
        else result.delete(id);
    }
    return [...result.values()];
}
export const sortedUnitValues = (values: number[]): number[] =>
    [...new Set(values)].sort((a, b) => a - b);
