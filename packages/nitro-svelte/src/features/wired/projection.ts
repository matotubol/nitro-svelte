/*
 * The graph the server stores and the list the editor shows, in both directions (D-W16).
 * Pure and vocabulary-free: a trigger is structurally a node nothing points at, and a
 * chain is a graph where every port carries at most one edge and nothing but a trigger
 * fans in. A document that is not that shape is REFUSED rather than mangled — the editor
 * then shows the raw JSON read-only, and the author's work is never silently rewritten.
 */

export type WiredNodeDocument = {
    key: string;
    type: string;
    override?: boolean;
    config?: unknown;
};

export type WiredEdgeDocument = {
    from: string;
    fromPort?: string;
    to: string;
    toPort?: string;
    sortOrder?: number;
};

export type WiredDocument = {
    name?: string;
    nodes?: WiredNodeDocument[];
    edges?: WiredEdgeDocument[];
};

/** One node as a row of the editor's list, with whatever hangs off its refusal port. */
export type WiredStep = {
    key: string;
    type: string;
    override: boolean;
    config: Record<string, unknown>;
    /** the port the chain continues on: next, true or done */
    nextPort: string;
    /** the port the nested list hangs off, or undefined when there is none */
    branchPort: string | undefined;
    branch: WiredStep[];
};

export type WiredProgramModel = {
    name: string;
    /** every node nothing points at; they all start the same chain */
    triggers: WiredStep[];
    /** the leading run of pass/fail gates, which must all pass for the steps to run */
    conditions: WiredStep[];
    steps: WiredStep[];
};

export type WiredProjection =
    | { readonly ok: true; readonly model: WiredProgramModel }
    | { readonly ok: false; readonly reason: string };

/** Ports a chain continues on, most specific first. */
const NEXT_PORTS = ['next', 'true', 'done'] as const;

/** Ports a nested list hangs off. */
const BRANCH_PORTS = ['false', 'failed'] as const;

const DEFAULT_NEXT_PORT = 'next';

const configOf = (node: WiredNodeDocument): Record<string, unknown> =>
    typeof node.config === 'object' &&
    node.config !== null &&
    !Array.isArray(node.config)
        ? { ...(node.config as Record<string, unknown>) }
        : {};

const refuse = (reason: string): WiredProjection => ({ ok: false, reason });

const quoted = (key: string): string => '"' + key + '"';

/**
 * The document as a step list, or the reason it is not a chain. Every refusal names the
 * node it is about, because "this program is not a chain" tells an author nothing.
 */
export const projectProgram = (document: WiredDocument): WiredProjection => {
    const nodes = document.nodes ?? [];
    const edges = document.edges ?? [];
    const byKey = new Map<string, WiredNodeDocument>();

    for (const node of nodes) {
        if (byKey.has(node.key)) {
            return refuse('two nodes share the key ' + quoted(node.key));
        }

        byKey.set(node.key, node);
    }

    const outgoing = new Map<string, Map<string, string>>();
    const incoming = new Map<string, string[]>();

    for (const edge of edges) {
        if (!byKey.has(edge.from)) {
            return refuse('an edge leaves the unknown ' + quoted(edge.from));
        }

        if (!byKey.has(edge.to)) {
            return refuse('an edge arrives at the unknown ' + quoted(edge.to));
        }

        const port = edge.fromPort ?? DEFAULT_NEXT_PORT;
        const ports = outgoing.get(edge.from) ?? new Map<string, string>();

        if (ports.has(port)) {
            return refuse(
                quoted(edge.from) +
                    ' forks: its ' +
                    quoted(port) +
                    ' port has two edges',
            );
        }

        ports.set(port, edge.to);
        outgoing.set(edge.from, ports);
        incoming.set(edge.to, [...(incoming.get(edge.to) ?? []), edge.from]);
    }

    const triggers = nodes.filter(node => !incoming.has(node.key));

    // a join is a graph, not a list — except several triggers starting the same chain,
    // which is how "any of these" is written
    for (const [key, sources] of incoming) {
        if (sources.length < 2) continue;

        if (sources.some(source => incoming.has(source))) {
            return refuse(quoted(key) + ' is reached from more than one step');
        }
    }

    const visited = new Set<string>();

    const chainFrom = (start: string | undefined): WiredStep[] | string => {
        const steps: WiredStep[] = [];
        let key = start;

        while (key !== undefined) {
            if (visited.has(key)) {
                return quoted(key) + ' is reached twice — the graph loops';
            }

            visited.add(key);

            const node = byKey.get(key);

            if (!node) return 'an edge arrives at the unknown ' + quoted(key);

            const ports = outgoing.get(key) ?? new Map<string, string>();
            const nextPort = NEXT_PORTS.find(port => ports.has(port));
            const branchPort = BRANCH_PORTS.find(port => ports.has(port));

            for (const port of ports.keys()) {
                if (port !== nextPort && port !== branchPort) {
                    return (
                        quoted(key) +
                        ' leaves on the port ' +
                        quoted(port) +
                        ', which no list can show'
                    );
                }
            }

            const branch = branchPort ? chainFrom(ports.get(branchPort)) : [];

            if (typeof branch === 'string') return branch;

            steps.push({
                key,
                type: node.type,
                override: node.override === true,
                config: configOf(node),
                nextPort: nextPort ?? DEFAULT_NEXT_PORT,
                branchPort,
                branch,
            });

            key = nextPort ? ports.get(nextPort) : undefined;
        }

        return steps;
    };

    const heads = new Set<string>();

    for (const trigger of triggers) {
        const ports = outgoing.get(trigger.key);

        if (!ports?.size) continue;

        const head = ports.get(DEFAULT_NEXT_PORT);

        if (ports.size > 1 || head === undefined) {
            return refuse(
                'the trigger ' + quoted(trigger.key) + ' leaves on more than "next"',
            );
        }

        heads.add(head);
    }

    if (heads.size > 1) return refuse('the triggers start different chains');

    const body = chainFrom([...heads][0]);

    if (typeof body === 'string') return refuse(body);

    for (const node of nodes) {
        if (triggers.includes(node) || visited.has(node.key)) continue;

        return refuse(quoted(node.key) + ' is not reachable from any trigger');
    }

    /*
     * The leading gates are the program's preconditions. A gate with a nested list is a
     * step like any other: it does something on the way past, so it cannot be lifted into
     * the "all of these must pass" block.
     */
    let gates = 0;

    while (
        gates < body.length &&
        body[gates].nextPort === 'true' &&
        body[gates].branchPort === undefined
    ) {
        gates++;
    }

    return {
        ok: true,
        model: {
            name: document.name ?? '',
            triggers: triggers.map(node => ({
                key: node.key,
                type: node.type,
                override: node.override === true,
                config: configOf(node),
                nextPort: DEFAULT_NEXT_PORT,
                branchPort: undefined,
                branch: [],
            })),
            conditions: body.slice(0, gates),
            steps: body.slice(gates),
        },
    };
};

/** The step list back as a document — the exact inverse of a projection that succeeded. */
export const documentOf = (model: WiredProgramModel): WiredDocument => {
    const nodes: WiredNodeDocument[] = [];
    const edges: WiredEdgeDocument[] = [];

    const emit = (step: WiredStep): void => {
        nodes.push({
            key: step.key,
            type: step.type,
            override: step.override,
            config: step.config,
        });
    };

    const walk = (steps: WiredStep[]): void => {
        steps.forEach((step, index) => {
            emit(step);

            if (index + 1 < steps.length) {
                edges.push({
                    from: step.key,
                    fromPort: step.nextPort,
                    to: steps[index + 1].key,
                });
            }

            if (step.branchPort && step.branch.length) {
                edges.push({
                    from: step.key,
                    fromPort: step.branchPort,
                    to: step.branch[0].key,
                });

                walk(step.branch);
            }
        });
    };

    const body = [...model.conditions, ...model.steps];

    for (const trigger of model.triggers) {
        emit(trigger);

        if (body.length) {
            edges.push({
                from: trigger.key,
                fromPort: DEFAULT_NEXT_PORT,
                to: body[0].key,
            });
        }
    }

    walk(body);

    return { name: model.name, nodes, edges };
};

/** The document text a save sends. */
export const serializeProgram = (model: WiredProgramModel): string =>
    JSON.stringify(documentOf(model));

/** A parsed document, or undefined when the text is not a JSON object at all. */
export const parseDocument = (json: string): WiredDocument | undefined => {
    try {
        const raw: unknown = JSON.parse(json);

        return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
            ? raw
            : undefined;
    } catch {
        return undefined;
    }
};
