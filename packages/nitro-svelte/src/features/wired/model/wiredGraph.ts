import type { WiredNode } from './wiredDocument';
import type { WiredProgram, WiredShape, WiredShapeItem } from './wiredLayout';

/*
 * Every edit the script can make, as a pure function from one program value to the next
 * (D-E6). Nothing here mutates: the state swaps the whole value and every view re-renders
 * from it. The author never draws an edge — placing a block is the only wiring gesture,
 * and where it lands is where the "+" was pressed (D-E30): after a block, at the foot,
 * inside a group, under a check's otherwise, or right before the block whose field asked
 * for a new selection (D-E32).
 */

/** Where a new node goes. */
export type WiredPlacement =
    | { readonly at: 'trigger' }
    /** at the foot of the main chain */
    | { readonly at: 'end' }
    /** right after this block, in whatever run it sits */
    | { readonly at: 'after'; readonly key: string }
    /** right before this block, in whatever run it sits */
    | { readonly at: 'before'; readonly key: string }
    /** into a check group */
    | { readonly at: 'member'; readonly groupKey: string }
    /** into what runs when a node fails */
    | { readonly at: 'otherwise'; readonly ownerKey: string };

const leaf = (key: string): WiredShapeItem => ({ key, members: [], otherwise: [] });

const withShape = (program: WiredProgram, shape: WiredShape): WiredProgram => ({
    ...program,
    shape,
});

/** A key nothing in the program uses; the server only asks that it be stable and unique. */
export const freshKey = (program: WiredProgram, type: string): string => {
    const taken = new Set(program.nodes.map(node => node.key));
    const stem = type.includes('.') ? type.slice(type.indexOf('.') + 1) : type;

    if (!taken.has(stem)) return stem;

    for (let index = 2; ; index++) {
        const key = `${stem}-${String(index)}`;

        if (!taken.has(key)) return key;
    }
};

/**
 * Rewrites the one run (the chain, a group's members, an otherwise chain) that holds
 * `key`, leaving every other run as it was; undefined when no run holds it, or when the
 * rewrite had nothing to change.
 */
const rewriteRunOf = (
    items: readonly WiredShapeItem[],
    key: string,
    rewrite: (
        run: readonly WiredShapeItem[],
        index: number,
    ) => WiredShapeItem[] | undefined,
): WiredShapeItem[] | undefined => {
    const index = items.findIndex(item => item.key === key);

    if (index >= 0) return rewrite(items, index);

    for (let position = 0; position < items.length; position++) {
        const item = items[position];
        const members = rewriteRunOf(item.members, key, rewrite);
        const otherwise = members
            ? undefined
            : rewriteRunOf(item.otherwise, key, rewrite);

        if (!members && !otherwise) continue;

        const next = [...items];

        next[position] = {
            ...item,
            members: members ?? item.members,
            otherwise: otherwise ?? item.otherwise,
        };

        return next;
    }

    return undefined;
};

const spliced = (
    run: readonly WiredShapeItem[],
    index: number,
    item: WiredShapeItem,
): WiredShapeItem[] => {
    const next = [...run];

    next.splice(index, 0, item);

    return next;
};

export const addNode = (
    program: WiredProgram,
    node: WiredNode,
    placement: WiredPlacement,
): WiredProgram => {
    const nodes = [...program.nodes, node];
    const shape = program.shape;
    const item = leaf(node.key);

    switch (placement.at) {
        case 'trigger':
            return {
                ...program,
                nodes,
                shape: { ...shape, triggers: [...shape.triggers, node.key] },
            };
        case 'end':
            return {
                ...program,
                nodes,
                shape: { ...shape, chain: [...shape.chain, item] },
            };
        case 'after':
        case 'before': {
            // after a trigger is the head of the chain: the triggers all start it
            if (shape.triggers.includes(placement.key)) {
                return {
                    ...program,
                    nodes,
                    shape: { ...shape, chain: [item, ...shape.chain] },
                };
            }

            const offset = placement.at === 'after' ? 1 : 0;
            const chain = rewriteRunOf(shape.chain, placement.key, (run, index) =>
                spliced(run, index + offset, item),
            );

            return {
                ...program,
                nodes,
                shape: { ...shape, chain: chain ?? [...shape.chain, item] },
            };
        }
        case 'member':
            return {
                ...program,
                nodes,
                shape: {
                    ...shape,
                    chain: mapItems(shape.chain, candidate =>
                        candidate.key === placement.groupKey
                            ? { ...candidate, members: [...candidate.members, item] }
                            : candidate,
                    ),
                },
            };
        case 'otherwise':
            return {
                ...program,
                nodes,
                shape: {
                    ...shape,
                    chain: mapItems(shape.chain, candidate =>
                        candidate.key === placement.ownerKey
                            ? {
                                  ...candidate,
                                  otherwise: [...candidate.otherwise, item],
                              }
                            : candidate,
                    ),
                },
            };
    }
};

const mapItems = (
    items: readonly WiredShapeItem[],
    visit: (item: WiredShapeItem) => WiredShapeItem,
): WiredShapeItem[] =>
    items.map(item =>
        visit({
            ...item,
            members: mapItems(item.members, visit),
            otherwise: mapItems(item.otherwise, visit),
        }),
    );

/** Every key under an item, the item itself included. */
const keysUnder = (item: WiredShapeItem): string[] => [
    item.key,
    ...item.members.flatMap(keysUnder),
    ...item.otherwise.flatMap(keysUnder),
];

/**
 * Takes a node out. A group's members are lifted into its place, so nothing an author
 * wrote is lost by deleting the box around it; a node's otherwise chain goes with it,
 * because without the node there is nothing to fail.
 */
export const removeNode = (program: WiredProgram, key: string): WiredProgram => {
    const removed = new Set<string>();

    const prune = (items: readonly WiredShapeItem[]): WiredShapeItem[] =>
        items.flatMap(item => {
            if (item.key === key) {
                removed.add(item.key);

                for (const gone of item.otherwise.flatMap(keysUnder)) removed.add(gone);

                return item.members;
            }

            return [
                {
                    ...item,
                    members: prune(item.members),
                    otherwise: prune(item.otherwise),
                },
            ];
        });

    const chain = prune(program.shape.chain);
    const triggers = program.shape.triggers.filter(trigger => trigger !== key);

    if (program.shape.triggers.includes(key)) removed.add(key);

    return {
        ...program,
        nodes: program.nodes.filter(node => !removed.has(node.key)),
        shape: { triggers, chain },
    };
};

/** How many nodes go with this one when it is removed, itself excluded. */
export const removalCount = (program: WiredProgram, key: string): number =>
    program.nodes.length - removeNode(program, key).nodes.length - 1;

/** Moves a node one place up or down in the run it sits in; the document's edges follow. */
export const moveNode = (
    program: WiredProgram,
    key: string,
    delta: -1 | 1,
): WiredProgram => {
    const shape = program.shape;

    // undefined at the end of a run: the same value comes back, which is what the state
    // checks before it saves
    const swapped = (
        run: readonly WiredShapeItem[],
        index: number,
    ): WiredShapeItem[] | undefined => {
        const target = index + delta;

        if (target < 0 || target >= run.length) return undefined;

        const next = [...run];

        [next[index], next[target]] = [next[target], next[index]];

        return next;
    };

    if (shape.triggers.includes(key)) {
        const triggers = swapped(
            shape.triggers.map(leaf),
            shape.triggers.indexOf(key),
        )?.map(item => item.key);

        return triggers ? withShape(program, { ...shape, triggers }) : program;
    }

    const chain = rewriteRunOf(shape.chain, key, swapped);

    return chain ? withShape(program, { ...shape, chain }) : program;
};

export const setConfig = (
    program: WiredProgram,
    key: string,
    config: Readonly<Record<string, unknown>>,
): WiredProgram => ({
    ...program,
    nodes: program.nodes.map(node => (node.key === key ? { ...node, config } : node)),
});

export const setOverride = (
    program: WiredProgram,
    key: string,
    override: boolean,
): WiredProgram => ({
    ...program,
    nodes: program.nodes.map(node => (node.key === key ? { ...node, override } : node)),
});

export const renameProgram = (program: WiredProgram, name: string): WiredProgram => ({
    ...program,
    name,
});

/** The item for a key wherever it sits, or undefined for a trigger or an unknown key. */
export const itemOf = (
    program: WiredProgram,
    key: string,
): WiredShapeItem | undefined => {
    const find = (items: readonly WiredShapeItem[]): WiredShapeItem | undefined => {
        for (const item of items) {
            if (item.key === key) return item;

            const inner = find(item.members) ?? find(item.otherwise);

            if (inner) return inner;
        }

        return undefined;
    };

    return find(program.shape.chain);
};
