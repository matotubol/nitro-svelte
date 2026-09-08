/*
 * The node-type vocabulary as the server publishes it (D-W15): one JSON document per
 * connect, and the editor renders every form from it. There is deliberately no per-node
 * code anywhere in the feature — a node type shipped on the server appears in the editor
 * with no client release, so anything this file cannot describe is a schema the server
 * must widen.
 *
 * The document carries its own English beside every i18n key (D-W23): a label for every
 * field, a title, a description and a category for every node type. Version 5 (round 7)
 * marks the fields a dialog folds away as advanced (D-E39), gives every node type a
 * category the chooser groups by (D-E42), and names no tile-or-players pick form any
 * more (D-E37).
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
    | 'Subject'
    | 'TileSet'
    | 'Furni'
    | 'FurniPicks'
    | 'FurniDefinition'
    | 'Variable'
    | 'NodeList';

/** The shapes a Subject field's value may take (D-E28, D-E37): a binding read off the frame, or a pick made in the room. */
export type WiredSubjectForm = 'binding' | 'furni' | 'tiles' | 'definition';

/** What role a node plays in a program's graph; the names are WiredNodeKind's. */
export type WiredNodeKind = 'Trigger' | 'Condition' | 'Selector' | 'Effect' | 'Control';

/**
 * What a node type is about, in the words of the user's tree (D-E42); the names are
 * WiredNodeCategory's. A server may add one this client has not heard of — it is still
 * shown, under its own name, after the ones listed here.
 */
export type WiredNodeCategory = string;

export type WiredField = {
    readonly name: string;
    readonly kind: WiredFieldKind;
    /** the server's English for this field, shown when the key has no translation */
    readonly label: string;
    readonly labelKey: string;
    readonly help: string | undefined;
    readonly helpKey: string | undefined;
    readonly required: boolean;
    readonly min: number | undefined;
    readonly max: number | undefined;
    /** the JSON literal the server publishes, already parsed, or undefined for none */
    readonly defaultValue: unknown;
    readonly choices: readonly string[];
    /** which binding kinds a Binding or Subject field accepts, or carries when it `produces`; empty is any */
    readonly bindingKinds: readonly string[];
    /** which forms a Subject field takes; empty is every form */
    readonly subjectForms: readonly WiredSubjectForm[];
    /** which node kinds a NodeList field may name */
    readonly nodeKinds: readonly string[];
    /** a Binding field that NAMES a new binding (a selector's `as`) rather than reading one */
    readonly produces: boolean;
    /** a field every node of the kind carries, published once per kind rather than per type */
    readonly common: boolean;
    /** a field the dialog folds away until it is wanted (D-E39) */
    readonly advanced: boolean;
};

/** One binding a node type always puts into the frame, what it holds, and how to say it. */
export type WiredProducedBinding = {
    readonly name: string;
    readonly kind: string;
    /** the sentence for it — "the player who triggered it" — or undefined on an older server */
    readonly label: string | undefined;
};

export type WiredNodeType = {
    readonly type: string;
    readonly kind: WiredNodeKind;
    readonly category: WiredNodeCategory;
    readonly title: string;
    readonly titleKey: string;
    readonly description: string | undefined;
    readonly descriptionKey: string | undefined;
    readonly ports: readonly string[];
    readonly produces: readonly WiredProducedBinding[];
    /** the type's own fields first, then the kind's common ones */
    readonly fields: readonly WiredField[];
};

export type WiredVocabulary = {
    readonly version: number;
    readonly nodes: readonly WiredNodeType[];
};

/** The document versions this client reads; the server bumps it when the shape changes. */
const SCHEMA_VERSIONS: readonly number[] = [5];

const FIELD_KINDS: readonly string[] = [
    'Int',
    'Decimal',
    'Bool',
    'Text',
    'Choice',
    'Duration',
    'Binding',
    'Subject',
    'TileSet',
    'Furni',
    'FurniPicks',
    'FurniDefinition',
    'Variable',
    'NodeList',
];

export const SUBJECT_FORMS: readonly WiredSubjectForm[] = [
    'binding',
    'furni',
    'tiles',
    'definition',
];

export const NODE_KINDS: readonly WiredNodeKind[] = [
    'Trigger',
    'Condition',
    'Selector',
    'Effect',
    'Control',
];

/** The order the chooser lists a family's categories in; the names are the server's (D-E42). */
export const CATEGORY_ORDER: readonly WiredNodeCategory[] = [
    'Player',
    'Furniture',
    'Room',
    'Timer',
    'Signal',
    'Variable',
    'Game',
    'Filter',
    'Flow',
    'Communication',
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

    return { name, kind, label: asText(record?.label) };
};

/** The forms as published; a server still naming one tile folds into tiles, and a form this client does not pick is dropped. */
const readSubjectForms = (raw: unknown): WiredSubjectForm[] => {
    const forms: WiredSubjectForm[] = [];

    for (const raw_form of asStrings(raw)) {
        const form = raw_form.toLowerCase();
        const known: WiredSubjectForm | undefined =
            form === 'tile'
                ? 'tiles'
                : (SUBJECT_FORMS as readonly string[]).includes(form)
                  ? (form as WiredSubjectForm)
                  : undefined;

        if (known && !forms.includes(known)) forms.push(known);
    }

    return forms;
};

const readField = (raw: unknown, common: boolean): WiredField | undefined => {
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
        subjectForms: readSubjectForms(record?.subjectForms),
        nodeKinds: asStrings(record?.nodeKinds),
        produces: record?.produces === true,
        common,
        advanced: record?.advanced === true,
    };
};

const readFields = (raw: unknown, common: boolean): WiredField[] =>
    (Array.isArray(raw) ? raw : [])
        .map(field => readField(field, common))
        .filter((field): field is WiredField => field !== undefined);

const readNodeType = (
    raw: unknown,
    commonFields: Partial<Record<WiredNodeKind, WiredField[]>>,
): WiredNodeType | undefined => {
    const record = asRecord(raw);
    const type = record?.type;
    const kind = record?.kind;

    if (typeof type !== 'string' || typeof kind !== 'string') return undefined;
    if (!(NODE_KINDS as readonly string[]).includes(kind)) return undefined;

    const nodeKind = kind as WiredNodeKind;
    const produces = Array.isArray(record?.produces) ? record.produces : [];

    return {
        type,
        kind: nodeKind,
        // a node with no category still has a place: the last heading of its family
        category: asText(record?.category) ?? 'Flow',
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
        fields: [
            ...readFields(record?.fields, false),
            ...(commonFields[nodeKind] ?? []),
        ],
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

    if (version === undefined || !SCHEMA_VERSIONS.includes(version)) return undefined;

    const commonFields: Partial<Record<WiredNodeKind, WiredField[]>> = {};
    const common = asRecord(record?.common) ?? {};

    for (const kind of NODE_KINDS) {
        if (kind in common) commonFields[kind] = readFields(common[kind], true);
    }

    const nodes = Array.isArray(record?.nodes) ? record.nodes : [];

    return {
        version,
        nodes: nodes
            .map(node => readNodeType(node, commonFields))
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

/** Whether a type's config needs the author's hand before it can compile. */
export const needsConfiguring = (nodeType: WiredNodeType): boolean =>
    nodeType.fields.some(field => field.required && field.defaultValue === undefined);

/** Whether a field holds what it would hold untouched, so a dialog knows if its advanced fold has anything to show. */
export const isDefaultValue = (field: WiredField, value: unknown): boolean =>
    value === undefined || JSON.stringify(value) === JSON.stringify(field.defaultValue);

/**
 * The categories of a set of node types in the chooser's order: the listed ones first,
 * then whatever else the server sent, in the order it sent them.
 */
export const categoriesOf = (nodes: readonly WiredNodeType[]): WiredNodeCategory[] => {
    const seen = nodes.map(node => node.category);
    const ordered = CATEGORY_ORDER.filter(category => seen.includes(category));

    for (const category of seen) {
        if (!ordered.includes(category)) ordered.push(category);
    }

    return ordered;
};

/**
 * The kind a type id belongs to when the vocabulary cannot say — the id's prefix is the
 * server's own naming rule, so a node from a newer server still lands in the script.
 */
export const kindFromTypeId = (type: string): WiredNodeKind | undefined => {
    const prefix = type.slice(0, type.indexOf('.'));

    switch (prefix) {
        case 'trigger':
            return 'Trigger';
        case 'condition':
            return 'Condition';
        case 'selector':
            return 'Selector';
        case 'effect':
            return 'Effect';
        case 'control':
            return 'Control';
        default:
            return undefined;
    }
};

/** The ports a type has when the vocabulary cannot say, by the same rule the server uses per kind. */
export const portsFromKind = (kind: WiredNodeKind | undefined): readonly string[] => {
    switch (kind) {
        case 'Condition':
            return ['true', 'false'];
        case 'Control':
            return ['done'];
        default:
            return ['next'];
    }
};
