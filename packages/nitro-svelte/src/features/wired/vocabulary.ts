/*
 * The node-type vocabulary as the server publishes it (D-W15): one JSON document per
 * connect, and the editor renders every form from it. There is deliberately no per-node
 * code here — a node type shipped on the server appears in the editor with no client
 * release, so anything this file cannot describe is a schema the server must widen.
 */

/** What editor one config field wants; the names are WiredConfigFieldKind's. */
export type WiredFieldKind =
    | 'Int'
    | 'Decimal'
    | 'Bool'
    | 'Text'
    | 'Choice'
    | 'Duration'
    | 'Binding'
    | 'Tile'
    | 'TileSet'
    | 'FurniPicks'
    | 'PlayerPicks'
    | 'Variable';

/** What role a node plays in a program's graph; the names are WiredNodeKind's. */
export type WiredNodeKind = 'Trigger' | 'Condition' | 'Selector' | 'Effect' | 'Control';

export type WiredField = {
    readonly name: string;
    readonly kind: WiredFieldKind;
    readonly labelKey: string;
    readonly required: boolean;
    readonly min: number | undefined;
    readonly max: number | undefined;
    /** the JSON literal the server publishes, already parsed, or undefined for none */
    readonly defaultValue: unknown;
    readonly choices: readonly string[];
    /** which binding kinds a Binding field accepts; empty means any */
    readonly bindingKinds: readonly string[];
};

export type WiredNodeType = {
    readonly type: string;
    readonly kind: WiredNodeKind;
    readonly cost: string;
    readonly costScope: string;
    readonly labelKey: string;
    readonly ports: readonly string[];
    /** binding names this type puts into the frame, e.g. `$actor` */
    readonly produces: readonly string[];
    readonly fields: readonly WiredField[];
};

export type WiredVocabulary = {
    readonly version: number;
    readonly nodes: readonly WiredNodeType[];
};

const FIELD_KINDS: readonly string[] = [
    'Int',
    'Decimal',
    'Bool',
    'Text',
    'Choice',
    'Duration',
    'Binding',
    'Tile',
    'TileSet',
    'FurniPicks',
    'PlayerPicks',
    'Variable',
];

const NODE_KINDS: readonly string[] = [
    'Trigger',
    'Condition',
    'Selector',
    'Effect',
    'Control',
];

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

const asStrings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];

const asNumber = (value: unknown): number | undefined =>
    typeof value === 'number' ? value : undefined;

const readField = (raw: unknown): WiredField | undefined => {
    const record = asRecord(raw);
    const name = record?.name;
    const kind = record?.kind;

    if (typeof name !== 'string' || typeof kind !== 'string') return undefined;
    if (!FIELD_KINDS.includes(kind)) return undefined;

    return {
        name,
        kind: kind as WiredFieldKind,
        labelKey: typeof record?.labelKey === 'string' ? record.labelKey : name,
        required: record?.required === true,
        min: asNumber(record?.min),
        max: asNumber(record?.max),
        defaultValue: record?.default,
        choices: asStrings(record?.choices),
        bindingKinds: asStrings(record?.bindingKinds),
    };
};

const readNodeType = (raw: unknown): WiredNodeType | undefined => {
    const record = asRecord(raw);
    const type = record?.type;
    const kind = record?.kind;

    if (typeof type !== 'string' || typeof kind !== 'string') return undefined;
    if (!NODE_KINDS.includes(kind)) return undefined;

    const fields = Array.isArray(record?.fields) ? record.fields : [];

    return {
        type,
        kind: kind as WiredNodeKind,
        cost: typeof record?.cost === 'string' ? record.cost : '',
        costScope: typeof record?.costScope === 'string' ? record.costScope : '',
        labelKey: typeof record?.labelKey === 'string' ? record.labelKey : type,
        ports: asStrings(record?.ports),
        produces: asStrings(record?.produces),
        fields: fields
            .map(readField)
            .filter((field): field is WiredField => field !== undefined),
    };
};

/**
 * The vocabulary packet's JSON, or undefined when it is not a document this editor can
 * read — a server ahead of this client bumps `version`, and refusing beats guessing.
 */
export const parseVocabulary = (json: string): WiredVocabulary | undefined => {
    if (!json) return undefined;

    let raw: unknown;

    try {
        raw = JSON.parse(json);
    } catch {
        return undefined;
    }

    const record = asRecord(raw);
    const version = asNumber(record?.version);

    if (version !== 1) return undefined;

    const nodes = Array.isArray(record?.nodes) ? record.nodes : [];

    return {
        version,
        nodes: nodes
            .map(readNodeType)
            .filter((node): node is WiredNodeType => node !== undefined),
    };
};

/** What a form starts a node's config at: every field's published default, and nothing else. */
export const defaultConfig = (nodeType: WiredNodeType): Record<string, unknown> => {
    const config: Record<string, unknown> = {};

    for (const field of nodeType.fields) {
        if (field.defaultValue !== undefined) config[field.name] = field.defaultValue;
    }

    return config;
};
