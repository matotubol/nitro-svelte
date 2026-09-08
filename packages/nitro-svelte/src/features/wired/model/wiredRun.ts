import type { WiredNode } from './wiredDocument';
import type { WiredShapeItem, WiredTypeInfo } from './wiredLayout';
import { delayOf } from './wiredSummary';

/*
 * Whether a block runs in the same instant as the one above it. Effects with nothing
 * between them fire together, so the script says "and" for the second; a check, a
 * selection, a pause, a box under the block above, or the block's own delay starts a
 * new "then".
 */
export const continuesRun = (
    items: readonly WiredShapeItem[],
    index: number,
    nodeOf: (key: string) => WiredNode | undefined,
    typeInfo: WiredTypeInfo,
    isGroup: (key: string) => boolean,
): boolean => {
    if (index === 0) return false;

    const previous = items[index - 1];
    const current = items[index];

    if (
        previous.members.length > 0 ||
        previous.otherwise.length > 0 ||
        isGroup(previous.key)
    )
        return false;

    const before = nodeOf(previous.key);
    const here = nodeOf(current.key);

    if (!before || !here) return false;
    if (
        typeInfo(before.type).kind !== 'Effect' ||
        typeInfo(here.type).kind !== 'Effect'
    )
        return false;

    return delayOf(here) === 0;
};
