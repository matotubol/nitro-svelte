import { bindingsAt, bindingsFor } from './wiredBindings';
import type { WiredProgram } from './wiredLayout';
import { itemOf } from './wiredGraph';
import type { WiredField, WiredVocabulary } from './wiredVocabulary';

/*
 * What the compiler would refuse, said before the save leaves (C4): required fields
 * without a value, numbers outside their range, a binding nothing upstream produces, two
 * selectors naming one output, a group with nothing in it. All of it comes from the
 * vocabulary, so it cannot disagree with a schema the server changes. The server's own
 * refusals still win when they arrive.
 */

export type WiredProblem = {
    /** the node it is about, or '' for the program itself */
    readonly nodeKey: string;
    readonly message: string;
};

const isEmpty = (field: WiredField, value: unknown): boolean => {
    if (value === undefined || value === null || value === '') return true;

    switch (field.kind) {
        case 'TileSet':
        case 'FurniPicks':
        case 'PlayerPicks':
        case 'NodeList':
            return Array.isArray(value) && value.length === 0;
        default:
            return false;
    }
};

export const problemsOf = (program: WiredProgram, vocabulary: WiredVocabulary | undefined): WiredProblem[] => {
    const problems: WiredProblem[] = [];
    const named = new Map<string, string>();

    if (program.shape.triggers.length === 0) {
        problems.push({ nodeKey: '', message: 'Needs a trigger' });
    }

    for (const node of program.nodes) {
        const nodeType = vocabulary?.nodes.find(candidate => candidate.type === node.type);

        if (!nodeType) {
            problems.push({ nodeKey: node.key, message: `Unknown component ${node.type}` });

            continue;
        }

        const offered = bindingsAt(program, node.key, vocabulary);

        for (const field of nodeType.fields) {
            const value = node.config[field.name];

            if (field.kind === 'NodeList') {
                if ((itemOf(program, node.key)?.members.length ?? 0) === 0) {
                    problems.push({ nodeKey: node.key, message: `${field.label}: nothing inside yet` });
                }

                continue;
            }

            if (isEmpty(field, value)) {
                if (field.required) problems.push({ nodeKey: node.key, message: `${field.label}: needed` });

                continue;
            }

            if ((field.kind === 'Int' || field.kind === 'Decimal' || field.kind === 'Duration') && typeof value === 'number') {
                if (field.min !== undefined && value < field.min) {
                    problems.push({ nodeKey: node.key, message: `${field.label}: at least ${String(field.min)}` });
                }

                if (field.max !== undefined && value > field.max) {
                    problems.push({ nodeKey: node.key, message: `${field.label}: at most ${String(field.max)}` });
                }
            }

            if (field.kind === 'Binding' && typeof value === 'string') {
                if (field.produces) {
                    const other = named.get(value);

                    if (other !== undefined && other !== node.key) {
                        problems.push({ nodeKey: node.key, message: `${value} is already named by another selection` });
                    }

                    named.set(value, node.key);
                } else if (!bindingsFor(offered, field.bindingKinds).some(option => option.name === value)) {
                    problems.push({ nodeKey: node.key, message: `${field.label}: nothing before this produces ${value}` });
                }
            }
        }
    }

    return problems;
};
