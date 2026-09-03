/*
 * The node-type vocabulary as the server publishes it (D-W15): one JSON document per
 * connect, and the editor renders every form from it. There is deliberately no per-node
 * code here — a node type shipped on the server appears in the editor with no client
 * release, so anything this file cannot describe is a schema the server must widen.
 *
 * The document carries its own English beside every i18n key (D-W23): a label for every
 * field, a title, a description and a category for every node type. The editor shows the
 * translation when it has one and the server's English when it does not, which is why a
 * form never reads as a list of JSON property names.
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
    | 'Furni'
    | 'FurniPicks'
    | 'FurniDefinition'
    | 'PlayerPicks'
    | 'Variable';

/** What role a node plays in a program's graph; the names are WiredNodeKind's. */
export type WiredNodeKind = 'Trigger' | 'Condition' | 'Selector' | 'Effect' | 'Control';

/** Which drawer of the add-step picker a node type sits in; the names are WiredNodeCategory's. */
export type WiredNodeCategory =
    | 'Triggers'
    | 'Conditions'
    | 'Selectors'
    | 'Control'
    | 'Movement'
    | 'Furniture'
    | 'Communication'
    | 'Variables'
    | 'Hotel';

export type WiredField = {
    readonly name: string;
    readonly kind: WiredFieldKind;
    /** the server's English for this field, shown when the key has no translation */
    readonly label: string;
    readonly labelKey: string;
    /** one sentence under the control, or undefined when the label says all of it */
    readonly help: string | undefined;
    readonly helpKey: string | undefined;
    readonly required: boolean;
    readonly min: number | undefined;
    readonly max: number | undefined;
    /** the JSON literal the server publishes, already parsed, or undefined for none */
    readonly defaultValue: unknown;
    readonly choices: readonly string[];
    /**
     * What a Binding field holds: which kinds it accepts when the node reads it, and
     * which kind it will carry when the node writes it (a selector's `as`). Empty is any.
     */
    readonly bindingKinds: readonly string[];
    /**
     * Whether this binding field NAMES a new binding rather than reading one (a selector's
     * `as`): the editor asks for a name to type instead of offering a list to choose from.
     */
    readonly produces: boolean;
};

/** One binding a node type always puts into the frame, and what it holds. */
export type WiredProducedBinding = {
    readonly name: string;
    readonly kind: string;
};

export type WiredNodeType = {
    readonly type: string;
    readonly kind: WiredNodeKind;
    readonly category: WiredNodeCategory;
    readonly cost: string;
    readonly costScope: string;
    /** the server's English name for the type, shown when the key has no translation */
    readonly title: string;
    readonly titleKey: string;
    readonly description: string | undefined;
    readonly descriptionKey: string | undefined;
    readonly ports: readonly string[];
    readonly produces: readonly WiredProducedBinding[];
    readonly fields: readonly WiredField[];
};

export type WiredVocabulary = {
    readonly version: number;
    readonly nodes: readonly WiredNodeType[];
};

/** The document shape this client reads; the server bumps it when the shape changes. */
const SCHEMA_VERSION = 2;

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
    'Furni',
    'FurniPicks',
    'FurniDefinition',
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

/** The order the add-step picker lists its drawers in; the names are the server's. */
export const CATEGORY_ORDER: readonly WiredNodeCategory[] = [
    'Triggers',
    'Conditions',
    'Selectors',
    'Control',
    'Movement',
    'Furniture',
    'Communication',
    'Variables',
    'Hotel',
];

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

const asStrings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];

const asNumber = (value: unknown): number | undefined =>
    typeof value === 'number' ? value : undefined;

const asText = (value: unknown): string | undefined =>
    typeof value === 'string' && value.length > 0 ? value : undefined;

const readProduced = (raw: unknown): WiredProducedBinding | undefined => {
    const record = asRecord(raw);
    const name = record?.name;
    const kind = record?.kind;

    if (typeof name !== 'string' || typeof kind !== 'string') return undefined;

    return { name, kind };
};

const readField = (raw: unknown): WiredField | undefined => {
    const record = asRecord(raw);
    const name = record?.name;
    const kind = record?.kind;

    if (typeof name !== 'string' || typeof kind !== 'string') return undefined;
    if (!FIELD_KINDS.includes(kind)) return undefined;

    return {
        name,
        kind: kind as WiredFieldKind,
        label: asText(record?.label) ?? name,
        labelKey: asText(record?.labelKey) ?? name,
        help: asText(record?.help),
        helpKey: asText(record?.helpKey),
        required: record?.required === true,
        min: asNumber(record?.min),
        max: asNumber(record?.max),
        defaultValue: record?.default,
        choices: asStrings(record?.choices),
        bindingKinds: asStrings(record?.bindingKinds),
        produces: record?.produces === true,
    };
};

const readNodeType = (raw: unknown): WiredNodeType | undefined => {
    const record = asRecord(raw);
    const type = record?.type;
    const kind = record?.kind;

    if (typeof type !== 'string' || typeof kind !== 'string') return undefined;
    if (!NODE_KINDS.includes(kind)) return undefined;

    const fields = Array.isArray(record?.fields) ? record.fields : [];
    const produces = Array.isArray(record?.produces) ? record.produces : [];
    const category = asText(record?.category);
    const known = CATEGORY_ORDER as readonly string[];

    return {
        type,
        kind: kind as WiredNodeKind,
        // a drawer this client has not heard of falls in with the flow control rather
        // than vanishing from the picker
        category:
            category !== undefined && known.includes(category)
                ? (category as WiredNodeCategory)
                : 'Control',
        cost: typeof record?.cost === 'string' ? record.cost : '',
        costScope: typeof record?.costScope === 'string' ? record.costScope : '',
        title: asText(record?.title) ?? type,
        titleKey: asText(record?.titleKey) ?? type,
        description: asText(record?.description),
        descriptionKey: asText(record?.descriptionKey),
        ports: asStrings(record?.ports),
        produces: produces
            .map(readProduced)
            .filter(
                (binding): binding is WiredProducedBinding => binding !== undefined,
            ),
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

    if (version !== SCHEMA_VERSION) return undefined;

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
