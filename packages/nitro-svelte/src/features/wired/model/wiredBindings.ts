import type { WiredProgram, WiredShapeItem } from './wiredLayout';
import { nodeByKey } from './wiredLayout';
import type { WiredNodeType, WiredVocabulary } from './wiredVocabulary';

/*
 * Which `$names` a node may read (D-W23), and how each is said (D-E29). A binding field
 * is a list of what actually exists where the node sits, never a text box: the shape
 * knows the chain, the vocabulary knows what each node type puts into the frame, and
 * between them there is one honest answer per node. Pure and rune-free — the views
 * derive from it.
 *
 * "Upstream" is everything the frame passed through to get here: every trigger (they all
 * start the same chain), then the chain ahead of this node; a group's members see what the
 * group sees; an otherwise chain sees the node it hangs off and everything before it.
 */

/** One `$name` on offer, with what it holds and how to say it. */
export type WiredBindingOption = {
    readonly name: string;
    /** the binding kind, as WiredBindingKind's names */
    readonly kind: string;
    /** the sentence: "the player who triggered it", or a selection's title and name */
    readonly label: string;
};

const producedBy = (
    config: Readonly<Record<string, unknown>>,
    nodeType: WiredNodeType | undefined,
): WiredBindingOption[] => {
    if (!nodeType) return [];

    const options: WiredBindingOption[] = nodeType.produces.map(binding => ({
        name: binding.name,
        kind: binding.kind,
        label: binding.label ?? binding.name,
    }));

    // a field marked `produces` names its own output, so what the node contributes is
    // whatever the author called it, holding the kinds that field declares
    for (const field of nodeType.fields) {
        if (field.kind !== 'Binding' || !field.produces) continue;

        const named = config[field.name];

        if (typeof named !== 'string' || !named.startsWith('$')) continue;

        for (const kind of field.bindingKinds) {
            options.push({ name: named, kind, label: `${nodeType.title} · ${named}` });
        }
    }

    return options;
};

const isUnder = (items: readonly WiredShapeItem[], key: string): boolean =>
    items.some(
        item =>
            item.key === key ||
            isUnder(item.members, key) ||
            isUnder(item.otherwise, key),
    );

/** The chain items the frame passed through before reaching `key`, outermost first. */
const upstreamOf = (
    items: readonly WiredShapeItem[],
    key: string,
): WiredShapeItem[] | undefined => {
    for (let index = 0; index < items.length; index++) {
        const item = items[index];

        if (item.key === key || isUnder(item.members, key))
            return items.slice(0, index);

        const inOtherwise = upstreamOf(item.otherwise, key);

        if (inOtherwise) return [...items.slice(0, index + 1), ...inOtherwise];
    }

    return undefined;
};

/** Every binding on offer to `key`, in the order the frame filled them, first namer wins. */
export const bindingsAt = (
    program: WiredProgram,
    key: string,
    vocabulary: WiredVocabulary | undefined,
): WiredBindingOption[] => {
    const typeOf = (type: string): WiredNodeType | undefined =>
        vocabulary?.nodes.find(node => node.type === type);

    // a trigger reads nothing but what it produces itself; every other node reads the
    // triggers' bindings too, because they all start the one chain
    const producers: string[] = program.shape.triggers.includes(key)
        ? []
        : [
              ...program.shape.triggers,
              ...(upstreamOf(program.shape.chain, key) ?? []).map(item => item.key),
          ];

    const options: WiredBindingOption[] = [];
    const seen = new Set<string>();

    for (const producer of producers) {
        const node = nodeByKey(program, producer);

        if (!node) continue;

        for (const option of producedBy(node.config, typeOf(node.type))) {
            if (seen.has(option.name)) continue;

            seen.add(option.name);
            options.push(option);
        }
    }

    return options;
};

/** Those of them a field will accept; a field naming no kinds accepts every one. */
export const bindingsFor = (
    options: readonly WiredBindingOption[],
    kinds: readonly string[],
): WiredBindingOption[] =>
    kinds.length === 0
        ? [...options]
        : options.filter(option => kinds.includes(option.kind));

/** The sentence for a `$name`, or the name itself when nothing on offer says it. */
export const labelOfBinding = (
    options: readonly WiredBindingOption[],
    name: string,
): string => options.find(option => option.name === name)?.label ?? name;
