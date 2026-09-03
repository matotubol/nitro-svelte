import type { WiredNode } from './wiredDocument';
import { columnOfFamily, familyOfKind } from './wiredFamily';
import type { WiredProgram, WiredShape, WiredShapeItem, WiredTypeInfo } from './wiredLayout';
import { nodeByKey } from './wiredLayout';

/*
 * Every edit the board can make, as a pure function from one program value to the next
 * (D-E6). Nothing here mutates: the state swaps the whole value and every view re-renders
 * from it, which is the whole fix for the unreactive editor this replaces. The author never
 * draws an edge — placing a node is the only wiring gesture, and these functions know where
 * each family lands (D-E9).
 */

/** Where a new node goes. */
export type WiredPlacement =
    | { readonly at: 'trigger' }
    /** onto the main chain, in its family's place */
    | { readonly at: 'chain' }
    /** into a check group */
    | { readonly at: 'member'; readonly groupKey: string }
    /** into what runs when a node fails */
    | { readonly at: 'otherwise'; readonly ownerKey: string };

const leaf = (key: string): WiredShapeItem => ({ key, members: [], otherwise: [] });

const withShape = (program: WiredProgram, shape: WiredShape): WiredProgram => ({ ...program, shape });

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

/** Where on a chain a node of this kind lands: gates before the first effect, effects at the end. */
const insertIndex = (
    chain: readonly WiredShapeItem[],
    program: WiredProgram,
    info: WiredTypeInfo,
    kindColumn: string,
): number => {
    if (kindColumn === 'effect') return chain.length;

    const index = chain.findIndex(item => columnOfItem(program, info, item) === 'effect');

    return index < 0 ? chain.length : index;
};

const columnOfItem = (program: WiredProgram, info: WiredTypeInfo, item: WiredShapeItem): string =>
    columnOfFamily(familyOfKind(info(nodeByKey(program, item.key)?.type ?? '').kind));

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

export const addNode = (
    program: WiredProgram,
    node: WiredNode,
    placement: WiredPlacement,
    info: WiredTypeInfo,
): WiredProgram => {
    const nodes = [...program.nodes, node];
    const shape = program.shape;

    switch (placement.at) {
        case 'trigger':
            return { ...program, nodes, shape: { ...shape, triggers: [...shape.triggers, node.key] } };
        case 'chain': {
            const column = columnOfFamily(familyOfKind(info(node.type).kind));
            const index = insertIndex(shape.chain, program, info, column);
            const chain = [...shape.chain];

            chain.splice(index, 0, leaf(node.key));

            return { ...program, nodes, shape: { ...shape, chain } };
        }
        case 'member':
            return {
                ...program,
                nodes,
                shape: {
                    ...shape,
                    chain: mapItems(shape.chain, item =>
                        item.key === placement.groupKey
                            ? { ...item, members: [...item.members, leaf(node.key)] }
                            : item,
                    ),
                },
            };
        case 'otherwise':
            return {
                ...program,
                nodes,
                shape: {
                    ...shape,
                    chain: mapItems(shape.chain, item =>
                        item.key === placement.ownerKey
                            ? { ...item, otherwise: [...item.otherwise, leaf(node.key)] }
                            : item,
                    ),
                },
            };
    }
};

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

            return [{ ...item, members: prune(item.members), otherwise: prune(item.otherwise) }];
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

/**
 * Moves a node one place up or down among the nodes drawn in its column, in whatever
 * list it sits in; the underlying chain order moves with it, so the document agrees.
 */
export const moveNode = (
    program: WiredProgram,
    key: string,
    delta: -1 | 1,
    info: WiredTypeInfo,
): WiredProgram => {
    const shape = program.shape;

    if (shape.triggers.includes(key)) {
        const triggers = [...shape.triggers];
        const index = triggers.indexOf(key);
        const target = index + delta;

        if (target < 0 || target >= triggers.length) return program;

        [triggers[index], triggers[target]] = [triggers[target], triggers[index]];

        return withShape(program, { ...shape, triggers });
    }

    const swapIn = (items: readonly WiredShapeItem[]): WiredShapeItem[] | undefined => {
        const index = items.findIndex(item => item.key === key);

        if (index < 0) {
            const next = items.map(item => {
                const members = swapIn(item.members);
                const otherwise = swapIn(item.otherwise);

                if (!members && !otherwise) return item;

                return { ...item, members: members ?? item.members, otherwise: otherwise ?? item.otherwise };
            });

            return next.some((item, position) => item !== items[position]) ? next : undefined;
        }

        const column = columnOfItem(program, info, items[index]);
        const siblings = items
            .map((item, position) => ({ item, position }))
            .filter(({ item }) => columnOfItem(program, info, item) === column);
        const place = siblings.findIndex(({ position }) => position === index);
        const target = place + delta;

        if (target < 0 || target >= siblings.length) return [...items];

        const neighbour = siblings[target];

        const moved = [...items];

        [moved[index], moved[neighbour.position]] = [moved[neighbour.position], moved[index]];

        return moved;
    };

    const chain = swapIn(shape.chain);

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

export const setOverride = (program: WiredProgram, key: string, override: boolean): WiredProgram => ({
    ...program,
    nodes: program.nodes.map(node => (node.key === key ? { ...node, override } : node)),
});

export const renameProgram = (program: WiredProgram, name: string): WiredProgram => ({ ...program, name });

/** The item for a key wherever it sits, or undefined for a trigger or an unknown key. */
export const itemOf = (program: WiredProgram, key: string): WiredShapeItem | undefined => {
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
