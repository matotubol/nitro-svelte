/*
 * The program document as the server stores it (WiredProgramDocument on the server): a
 * name, nodes keyed by a stable string, and edges between ports. This file only reads and
 * writes that JSON; what the shape means is wiredLayout's business.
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

/** One node as the editor holds it: the config always an object, `override` always a bool. */
export type WiredNode = {
    readonly key: string;
    readonly type: string;
    /** a trigger that suppresses lower-origin programs' matches; meaningless elsewhere */
    readonly override: boolean;
    readonly config: Readonly<Record<string, unknown>>;
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** The packet's JSON as a document, or undefined when it is not one. */
export const parseDocument = (json: string): WiredDocument | undefined => {
    if (!json) return undefined;

    let raw: unknown;

    try {
        raw = JSON.parse(json);
    } catch {
        return undefined;
    }

    if (!isRecord(raw)) return undefined;

    const nodes = Array.isArray(raw.nodes) ? raw.nodes : [];
    const edges = Array.isArray(raw.edges) ? raw.edges : [];

    return {
        name: typeof raw.name === 'string' ? raw.name : undefined,
        nodes: nodes.filter(
            (node): node is WiredNodeDocument =>
                isRecord(node) &&
                typeof node.key === 'string' &&
                typeof node.type === 'string',
        ),
        edges: edges.filter(
            (edge): edge is WiredEdgeDocument =>
                isRecord(edge) &&
                typeof edge.from === 'string' &&
                typeof edge.to === 'string',
        ),
    };
};

export const nodeOf = (document: WiredNodeDocument): WiredNode => ({
    key: document.key,
    type: document.type,
    override: document.override === true,
    config: isRecord(document.config) ? { ...document.config } : {},
});

export const serializeDocument = (document: WiredDocument): string =>
    JSON.stringify(document);
