import type { WiredNode } from './wiredDocument';
import { readSubject } from './wiredSubject';
import type { WiredField, WiredNodeType } from './wiredVocabulary';
import { isDefaultValue } from './wiredVocabulary';

/*
 * A block's one line under its title (D-E17): the config, said in the fewest words the
 * schema allows. Nothing per node type — every piece comes from a field's kind and value,
 * so a type the server ships tomorrow summarises itself. A binding is said the way its
 * producer says it (D-E29) when the caller can look that up, else by its name. An
 * advanced field (D-E39) speaks only when it was changed from its default, so the common
 * program's line stays short.
 */

/** Enum names the server publishes as choices, said the way a person would. */
const CHOICE_WORDS: Readonly<Record<string, string>> = {
    Equal: '=',
    NotEqual: '≠',
    GreaterThan: '>',
    LessThan: '<',
    GreaterThanOrEqual: '≥',
    LessThanOrEqual: '≤',
};

const CHOICE_WORDS_BY_SYMBOL: Readonly<Record<string, true>> = Object.fromEntries(
    Object.values(CHOICE_WORDS).map(symbol => [symbol, true]),
);

/** A choice value for a person: the symbol when it has one, else the name spaced and lowered. */
export const choiceWord = (value: string): string =>
    CHOICE_WORDS[value] ??
    value
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .toLowerCase();

export const seconds = (ms: number): string =>
    `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)} s`;

const count = (n: number, one: string, many: string): string =>
    `${String(n)} ${n === 1 ? one : many}`;

/** How a `$name` is said; undefined leaves the name as it is. */
export type WiredBindingLabeller = (name: string) => string;

const subjectPiece = (
    value: unknown,
    labelOf: WiredBindingLabeller,
): string | undefined => {
    const subject = readSubject(value);

    if (!subject) return undefined;

    switch (subject.form) {
        case 'binding':
            return labelOf(subject.name);
        case 'furni':
            return subject.members.length > 0
                ? count(subject.members.length, 'piece', 'pieces')
                : undefined;
        case 'tiles':
            return subject.tiles.length === 1
                ? `${String(subject.tiles[0].x)}, ${String(subject.tiles[0].y)}`
                : subject.tiles.length > 0
                  ? count(subject.tiles.length, 'tile', 'tiles')
                  : undefined;
        case 'definition':
            return 'every piece of one kind';
        case 'players':
            return subject.players.length > 0
                ? count(subject.players.length, 'player', 'players')
                : undefined;
    }
};

const pieceOf = (
    field: WiredField,
    value: unknown,
    labelOf: WiredBindingLabeller,
): string | undefined => {
    if (value === undefined || value === null || value === '') return undefined;

    switch (field.kind) {
        case 'Int':
        case 'Decimal':
            return typeof value === 'number' ? String(value) : undefined;
        case 'Bool':
            return value === true ? field.label.toLowerCase() : undefined;
        case 'Text':
            return typeof value === 'string' ? `“${value}”` : undefined;
        case 'Choice':
            return typeof value === 'string' ? choiceWord(value) : undefined;
        case 'Duration':
            return typeof value === 'number' && value > 0 ? seconds(value) : undefined;
        case 'Binding':
            return typeof value === 'string'
                ? field.produces
                    ? value
                    : labelOf(value)
                : undefined;
        case 'Subject':
            return subjectPiece(value, labelOf);
        case 'Variable':
            return typeof value === 'string' ? value : undefined;
        case 'TileSet':
            return Array.isArray(value) && value.length > 0
                ? count(value.length, 'tile', 'tiles')
                : undefined;
        case 'Furni':
            return typeof value === 'number' ? '1 piece' : undefined;
        case 'FurniPicks':
            return Array.isArray(value) && value.length > 0
                ? count(value.length, 'piece', 'pieces')
                : undefined;
        case 'FurniDefinition':
            return typeof value === 'number' ? 'one kind' : undefined;
        case 'NodeList':
            return undefined;
    }
};

const asIs: WiredBindingLabeller = name => name;

/**
 * The line: the node's own fields in schema order, the common fields left to the chips,
 * the advanced ones only where they were changed, capped at three pieces with a
 * comparison sign riding free (it says nothing without what follows it); the description
 * when the config says nothing.
 */
export const summaryOf = (
    node: WiredNode,
    nodeType: WiredNodeType | undefined,
    labelOf: WiredBindingLabeller = asIs,
): string => {
    if (!nodeType) return node.type;

    const pieces: string[] = [];
    let counted = 0;

    for (const field of nodeType.fields) {
        if (field.common) continue;

        const value = node.config[field.name];

        if (field.advanced && isDefaultValue(field, value)) continue;

        const piece = pieceOf(field, value, labelOf);

        if (piece === undefined) continue;

        pieces.push(field.kind === 'Binding' && field.produces ? `→ ${piece}` : piece);

        if (!(field.kind === 'Choice' && piece in CHOICE_WORDS_BY_SYMBOL)) counted++;

        if (counted === 3) break;
    }

    return pieces.length > 0 ? pieces.join(' ') : (nodeType.description ?? '');
};

/** The ms an effect waits before it runs, or 0. */
export const delayOf = (node: WiredNode): number =>
    typeof node.config.delayMs === 'number' ? node.config.delayMs : 0;

/** The signal a node sends or listens for, or undefined when it is not that kind of node. */
export const signalOf = (
    node: WiredNode,
    nodeType: WiredNodeType | undefined,
): string | undefined => {
    if (!nodeType) return undefined;

    const isSignal =
        nodeType.type === 'effect.emit_signal' || nodeType.type === 'trigger.signal';

    if (!isSignal) return undefined;

    const field = nodeType.fields.find(candidate => candidate.kind === 'Text');
    const value = field ? node.config[field.name] : undefined;

    return typeof value === 'string' && value.length > 0 ? value : undefined;
};
