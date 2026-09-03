import type { WiredProgramModel, WiredStep } from './projection';
import type { WiredNodeType, WiredVocabulary } from './vocabulary';

/*
 * Which `$names` a step may read (D-W23). A binding field is a dropdown of what actually
 * exists where the step sits, never a text box: the projection knows the chain, the
 * vocabulary knows what each node type puts into the frame, and between them there is one
 * honest answer per step. Pure and rune-free — the views derive from it.
 *
 * "Upstream" is everything the frame passed through to get here: every trigger (they all
 * start the same chain), then the conditions and steps ahead of this one, and, when the
 * step sits in a refusal branch, the step the branch hangs off and everything before it.
 */

/** One `$name` on offer, with what it holds and who put it there. */
export type WiredBindingOption = {
    readonly name: string;
    /** the binding kind, as WiredBindingKind's names */
    readonly kind: string;
    /** the title of the step that produces it, for the dropdown's second line */
    readonly from: string;
};

/** What a node type contributes to the frame, given the config the author wrote. */
const producedBy = (
    step: WiredStep,
    nodeType: WiredNodeType | undefined,
): WiredBindingOption[] => {
    if (!nodeType) return [];

    const options: WiredBindingOption[] = nodeType.produces.map(binding => ({
        name: binding.name,
        kind: binding.kind,
        from: nodeType.title,
    }));

    // a field marked `produces` names its own output, so what the node contributes is
    // whatever the author called it, holding the kinds that field declares
    for (const field of nodeType.fields) {
        if (field.kind !== 'Binding' || !field.produces) continue;

        const named = step.config[field.name];

        if (typeof named !== 'string' || !named.startsWith('$')) continue;

        for (const kind of field.bindingKinds)
            options.push({ name: named, kind, from: nodeType.title });
    }

    return options;
};

/** The steps the frame passed through before this one, outermost first. */
const upstreamOf = (
    steps: readonly WiredStep[],
    key: string,
): WiredStep[] | undefined => {
    for (let index = 0; index < steps.length; index++) {
        const step = steps[index];

        if (step.key === key) return steps.slice(0, index);

        const inBranch = upstreamOf(step.branch, key);

        // the branch hangs off this step, so everything up to and including it is upstream
        if (inBranch) return [...steps.slice(0, index + 1), ...inBranch];
    }

    return undefined;
};

/**
 * Every binding on offer to `stepKey`, in the order the frame filled them, with duplicates
 * of one name folded into the first that named it.
 */
export const bindingsAt = (
    model: WiredProgramModel,
    stepKey: string,
    vocabulary: WiredVocabulary | undefined,
): WiredBindingOption[] => {
    const typeOf = (type: string): WiredNodeType | undefined =>
        vocabulary?.nodes.find(node => node.type === type);

    const body = [...model.conditions, ...model.steps];
    const upstream = upstreamOf(body, stepKey);

    // a trigger reads nothing but what it produces itself; every other step reads the
    // triggers' bindings too, because they all start the one chain
    const producers = model.triggers.some(trigger => trigger.key === stepKey)
        ? []
        : [...model.triggers, ...(upstream ?? [])];

    const options: WiredBindingOption[] = [];
    const seen = new Set<string>();

    for (const step of producers) {
        for (const option of producedBy(step, typeOf(step.type))) {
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
