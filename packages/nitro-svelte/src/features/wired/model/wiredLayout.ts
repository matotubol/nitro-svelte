import type { WiredDocument, WiredNode, WiredNodeDocument } from './wiredDocument';
import { isRecord, nodeOf } from './wiredDocument';
import type { WiredFamily } from './wiredFamily';
import { columnOfFamily, familyOfKind } from './wiredFamily';
import type { WiredNodeKind, WiredVocabulary } from './wiredVocabulary';
import { kindFromTypeId, portsFromKind } from './wiredVocabulary';

/*
 * The board is the document (D-E2), in the one shape a board can draw without wires
 * (D-E22): the triggers all start ONE chain; the chain is a line of nodes each continuing
 * on its pass port; a check's fail port and an effect's `failed` port hang an "otherwise"
 * chain off it; a check group (D-E21) holds member checks that are not on any chain.
 * Columns come from kinds, so a check may not follow an effect on the same chain — that
 * is the one order the columns could not tell the truth about.
 *
 * A document in that shape is read into a WiredProgram and written back edge for edge;
 * a document in any other shape (a fork, a join, a cycle, a check after an effect) is
 * refused with the reason, and the editor shows it read-only rather than mangling it.
 */

export type WiredShapeItem = {
    readonly key: string;
    /** a check group's member checks, none of which is on a chain */
    readonly members: readonly WiredShapeItem[];
    /** what runs when this node's check fails or its effect cannot be done */
    readonly otherwise: readonly WiredShapeItem[];
};

export type WiredShape = {
    readonly triggers: readonly string[];
    readonly chain: readonly WiredShapeItem[];
};

export type WiredProgram = {
    readonly name: string;
    readonly nodes: readonly WiredNode[];
    readonly shape: WiredShape;
};

export type WiredReading =
    | { readonly ok: true; readonly program: WiredProgram }
    | { readonly ok: false; readonly reason: string; readonly name: string; readonly nodes: readonly WiredNode[] };

/** What the reader needs to know about a type: the vocabulary's word, or the type id's own. */
export type WiredTypeInfo = (type: string) => {
    readonly kind: WiredNodeKind | undefined;
    readonly ports: readonly string[];
};

export const typeInfoOf =
    (vocabulary: WiredVocabulary | undefined): WiredTypeInfo =>
    type => {
        const nodeType = vocabulary?.nodes.find(node => node.type === type);
        const kind = nodeType?.kind ?? kindFromTypeId(type);

        return { kind, ports: nodeType?.ports ?? portsFromKind(kind) };
    };

const DEFAULT_PORT = 'next';

/** The port a chain continues on past this node. */
export const onwardPort = (ports: readonly string[]): string =>
    ports.includes('true') ? 'true' : ports.includes('done') ? 'done' : DEFAULT_PORT;

/** The port an "otherwise" chain hangs off, or undefined when the node has none. */
export const branchPort = (ports: readonly string[]): string | undefined =>
    ports.includes('false') ? 'false' : ports.includes('failed') ? 'failed' : undefined;

const quoted = (key: string): string => '"' + key + '"';

/** The keys a check group names as its members, in the order it evaluates them. */
export const memberKeysOf = (node: WiredNode): readonly string[] =>
    Array.isArray(node.config.conditions)
        ? node.config.conditions.filter((key): key is string => typeof key === 'string')
        : [];

class Refusal extends Error {}

// annotated on the binding, not the arrow: that is what lets a call narrow what follows it
const refuse: (reason: string) => never = reason => {
    throw new Refusal(reason);
};

const columnOf = (kind: WiredNodeKind | undefined): WiredFamily =>
    columnOfFamily(familyOfKind(kind));

/**
 * The document as a program, or why it is not one the board can draw. Every refusal names
 * the node it is about, because "this program is not a chain" tells an author nothing.
 */
export const readProgram = (document: WiredDocument, info: WiredTypeInfo): WiredReading => {
    const nodes = (document.nodes ?? []).map(nodeOf);
    const name = document.name ?? '';

    try {
        return { ok: true, program: { name, nodes, shape: readShape(nodes, document, info) } };
    } catch (error) {
        if (error instanceof Refusal) return { ok: false, reason: error.message, name, nodes };

        throw error;
    }
};

const readShape = (
    nodes: readonly WiredNode[],
    document: WiredDocument,
    info: WiredTypeInfo,
): WiredShape => {
    const byKey = new Map<string, WiredNode>();

    for (const node of nodes) {
        if (byKey.has(node.key)) refuse('two nodes share the key ' + quoted(node.key));

        byKey.set(node.key, node);
    }

    const kindOf = (key: string): WiredNodeKind | undefined => {
        const node = byKey.get(key);

        return node ? info(node.type).kind : undefined;
    };

    // one edge per port: a port with two is a fork, which no column order can show
    const edges = new Map<string, Map<string, string>>();
    const incoming = new Map<string, number>();
    const unused = new Set<string>();

    for (const edge of document.edges ?? []) {
        if (!byKey.has(edge.from)) refuse('an edge leaves the unknown ' + quoted(edge.from));
        if (!byKey.has(edge.to)) refuse('an edge arrives at the unknown ' + quoted(edge.to));

        const port = edge.fromPort ?? DEFAULT_PORT;
        const ports = edges.get(edge.from) ?? new Map<string, string>();

        if (ports.has(port)) {
            refuse(quoted(edge.from) + ' forks: its ' + quoted(port) + ' port has two edges');
        }

        ports.set(port, edge.to);
        edges.set(edge.from, ports);
        incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
        unused.add(edge.from + '|' + port);
    }

    const edgeFrom = (key: string, port: string): string | undefined => {
        const to = edges.get(key)?.get(port);

        if (to !== undefined) unused.delete(key + '|' + port);

        return to;
    };

    // members belong to exactly one group, are checks, and touch no edge
    const groupOf = new Map<string, string>();

    for (const node of nodes) {
        if (kindOf(node.key) !== 'Condition') continue;

        for (const member of memberKeysOf(node)) {
            if (member === node.key) refuse(quoted(node.key) + ' names itself as a member');
            if (!byKey.has(member)) refuse(quoted(node.key) + ' names the unknown member ' + quoted(member));
            if (kindOf(member) !== 'Condition') refuse(quoted(member) + ' is not a check, so it cannot be a member');
            if (groupOf.has(member)) refuse(quoted(member) + ' is a member of two groups');
            if (edges.has(member) || incoming.has(member)) refuse(quoted(member) + ' is a member and on the chain at once');

            groupOf.set(member, node.key);
        }
    }

    const visited = new Set<string>();

    const membersOf = (key: string, depth: number): WiredShapeItem[] => {
        const node = byKey.get(key);

        if (!node) return [];
        if (depth > 8) refuse(quoted(key) + ' nests groups too deep');

        return memberKeysOf(node).map(member => {
            if (visited.has(member)) refuse(quoted(member) + ' is reached twice');

            visited.add(member);

            return { key: member, members: membersOf(member, depth + 1), otherwise: [] };
        });
    };

    const walk = (start: string | undefined): WiredShapeItem[] => {
        const items: WiredShapeItem[] = [];
        let key = start;
        let pastEffects = false;

        while (key !== undefined) {
            if (visited.has(key)) refuse(quoted(key) + ' is reached twice');

            visited.add(key);

            const node = byKey.get(key);

            if (!node) refuse('an edge arrives at the unknown ' + quoted(key));

            const { kind, ports } = info(node.type);

            if (kind === 'Trigger') refuse(quoted(key) + ' is a trigger in the middle of a chain');

            const column = columnOf(kind);

            if (column === 'effect') pastEffects = true;
            else if (column === 'check' && pastEffects) {
                refuse(quoted(key) + ' is a check after an effect, which the columns cannot show');
            }

            const branch = branchPort(ports);
            const otherwiseStart = branch === undefined ? undefined : edgeFrom(key, branch);

            items.push({
                key,
                members: membersOf(key, 0),
                otherwise: walk(otherwiseStart),
            });

            key = edgeFrom(key, onwardPort(ports));
        }

        return items;
    };

    const triggers = nodes.filter(node => kindOf(node.key) === 'Trigger').map(node => node.key);
    const heads = new Set<string>();

    for (const trigger of triggers) {
        const to = edgeFrom(trigger, DEFAULT_PORT);

        if (to !== undefined) heads.add(to);
    }

    if (heads.size > 1) refuse('the triggers do not all start the same chain');

    let head: string | undefined = heads.size > 0 ? [...heads][0] : undefined;

    if (head === undefined) {
        // no trigger points anywhere: a chain may still exist, and it must have one start
        const starts = nodes
            .map(node => node.key)
            .filter(key => kindOf(key) !== 'Trigger' && !groupOf.has(key) && !incoming.has(key));

        if (starts.length > 1) refuse(quoted(starts[0]) + ' and ' + quoted(starts[1]) + ' both start a chain');

        head = starts[0];
    }

    const chain = walk(head);

    for (const node of nodes) {
        if (kindOf(node.key) === 'Trigger' || visited.has(node.key)) continue;

        refuse(quoted(node.key) + ' is not on the chain');
    }

    const stray = unused.size > 0 ? [...unused][0] : undefined;

    if (stray !== undefined) {
        const [from, port] = stray.split('|');

        refuse(quoted(from) + ' has an edge on its ' + quoted(port) + ' port that leads nowhere the board can show');
    }

    return { triggers, chain };
};

/** The program as the document the server stores: every edge written from the shape. */
export const writeDocument = (program: WiredProgram, info: WiredTypeInfo): WiredDocument => {
    const membersByKey = new Map<string, readonly string[]>();
    const edges: WiredDocument['edges'] = [];

    const emit = (items: readonly WiredShapeItem[]): void => {
        items.forEach((item, index) => {
            const ports = info(nodeTypeOf(program, item.key)).ports;
            const branch = branchPort(ports);

            if (item.members.length > 0 || hasMemberList(program, item.key)) {
                membersByKey.set(item.key, item.members.map(member => member.key));

                collectMembers(item.members);
            }

            if (branch !== undefined && item.otherwise.length > 0) {
                edges.push({ from: item.key, fromPort: branch, to: item.otherwise[0].key });

                emit(item.otherwise);
            }

            const next = index + 1 < items.length ? items[index + 1] : undefined;

            if (next) edges.push({ from: item.key, fromPort: onwardPort(ports), to: next.key });
        });
    };

    const collectMembers = (members: readonly WiredShapeItem[]): void => {
        for (const member of members) {
            if (member.members.length > 0 || hasMemberList(program, member.key)) {
                membersByKey.set(member.key, member.members.map(inner => inner.key));

                collectMembers(member.members);
            }
        }
    };

    const head = program.shape.chain.length > 0 ? program.shape.chain[0] : undefined;

    if (head) {
        for (const trigger of program.shape.triggers) {
            edges.push({ from: trigger, fromPort: DEFAULT_PORT, to: head.key });
        }
    }

    emit(program.shape.chain);

    const nodes: WiredNodeDocument[] = program.nodes.map(node => {
        const members = membersByKey.get(node.key);
        const config = members ? { ...node.config, conditions: [...members] } : node.config;
        const document: WiredNodeDocument = { key: node.key, type: node.type };

        if (node.override) document.override = true;
        if (Object.keys(config).length > 0) document.config = config;

        return document;
    });

    return { name: program.name, nodes, edges };
};

const hasMemberList = (program: WiredProgram, key: string): boolean =>
    Array.isArray(nodeByKey(program, key)?.config.conditions);

const nodeTypeOf = (program: WiredProgram, key: string): string =>
    nodeByKey(program, key)?.type ?? '';

export const nodeByKey = (program: WiredProgram, key: string): WiredNode | undefined =>
    program.nodes.find(node => node.key === key);

/** The board's four columns, from the main chain; nesting stays on the items. */
export type WiredBoard = {
    readonly triggers: readonly WiredNode[];
    readonly checks: readonly WiredShapeItem[];
    readonly selections: readonly WiredShapeItem[];
    readonly effects: readonly WiredShapeItem[];
};

export const boardOf = (program: WiredProgram, info: WiredTypeInfo): WiredBoard => {
    const column = (item: WiredShapeItem): WiredFamily =>
        columnOf(info(nodeTypeOf(program, item.key)).kind);

    return {
        triggers: program.shape.triggers
            .map(key => nodeByKey(program, key))
            .filter((node): node is WiredNode => node !== undefined),
        checks: program.shape.chain.filter(item => column(item) === 'check'),
        selections: program.shape.chain.filter(item => column(item) === 'selection'),
        effects: program.shape.chain.filter(item => column(item) === 'effect'),
    };
};

/** A program with nothing in it yet. */
export const emptyProgram = (name: string): WiredProgram => ({
    name,
    nodes: [],
    shape: { triggers: [], chain: [] },
});

/** Whether a config carries anything worth writing; used when a document is normalised. */
export const isEmptyConfig = (config: unknown): boolean =>
    !isRecord(config) || Object.keys(config).length === 0;
