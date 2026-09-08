import { bindingsAt, bindingsFor } from './wiredBindings';
import { itemOf } from './wiredGraph';
import type { WiredProgram } from './wiredLayout';
import type { WiredSubject } from './wiredSubject';
import { isSubjectEmpty, readSubject } from './wiredSubject';
import type { WiredField, WiredSubjectForm, WiredVocabulary } from './wiredVocabulary';

/*
 * What the compiler would refuse, said before the save leaves (C4): required fields
 * without a value, numbers outside their range, a binding nothing upstream produces, a
 * subject in a form the field does not take, two selectors naming one output, a group
 * with nothing in it. All of it comes from the vocabulary, so it cannot disagree with a
 * schema the server changes. The server's own refusals still win when they arrive.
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
        case 'NodeList':
            return Array.isArray(value) && value.length === 0;
        case 'Subject':
            return isSubjectEmpty(readSubject(value));
        default:
            return false;
    }
};

/** A form the way the server's refusals say it. */
const formWord = (form: WiredSubjectForm | WiredSubject['form']): string => {
    switch (form) {
        case 'binding':
            return 'a binding';
        case 'furni':
            return 'furniture picked in the room';
        case 'tiles':
            return 'tiles picked in the room';
        case 'definition':
            return 'a kind of furniture';
        case 'players':
            return 'players picked in the room';
    }
};

/** What an empty pick is missing, in the server's words. */
const emptyPickWord = (form: WiredSubject['form']): string | undefined => {
    switch (form) {
        case 'furni':
            return 'must pick at least one piece of furniture';
        case 'tiles':
            return 'must pick at least one tile';
        case 'players':
            return 'must pick at least one player';
        default:
            return undefined;
    }
};

export const problemsOf = (
    program: WiredProgram,
    vocabulary: WiredVocabulary | undefined,
): WiredProblem[] => {
    const problems: WiredProblem[] = [];
    const named = new Map<string, string>();

    if (program.shape.triggers.length === 0) {
        problems.push({ nodeKey: '', message: 'Needs a trigger' });
    }

    for (const node of program.nodes) {
        const nodeType = vocabulary?.nodes.find(
            candidate => candidate.type === node.type,
        );

        if (!nodeType) {
            problems.push({
                nodeKey: node.key,
                message: `Unknown component ${node.type}`,
            });

            continue;
        }

        const offered = bindingsAt(program, node.key, vocabulary);

        for (const field of nodeType.fields) {
            const value = node.config[field.name];

            if (field.kind === 'NodeList') {
                if ((itemOf(program, node.key)?.members.length ?? 0) === 0) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: nothing inside yet`,
                    });
                }

                continue;
            }

            if (isEmpty(field, value)) {
                const subject =
                    field.kind === 'Subject' ? readSubject(value) : undefined;
                const emptyPick = subject ? emptyPickWord(subject.form) : undefined;

                if (emptyPick)
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label} ${emptyPick}`,
                    });
                else if (field.required)
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: needed`,
                    });

                continue;
            }

            if (
                (field.kind === 'Int' ||
                    field.kind === 'Decimal' ||
                    field.kind === 'Duration') &&
                typeof value === 'number'
            ) {
                if (field.min !== undefined && value < field.min) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: at least ${String(field.min)}`,
                    });
                }

                if (field.max !== undefined && value > field.max) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: at most ${String(field.max)}`,
                    });
                }
            }

            if (field.kind === 'Binding' && typeof value === 'string') {
                if (field.produces) {
                    const other = named.get(value);

                    if (other !== undefined && other !== node.key) {
                        problems.push({
                            nodeKey: node.key,
                            message: `${value} is already named by another selection`,
                        });
                    }

                    named.set(value, node.key);
                } else if (
                    !bindingsFor(offered, field.bindingKinds).some(
                        option => option.name === value,
                    )
                ) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: nothing before this produces ${value}`,
                    });
                }
            }

            if (field.kind === 'Subject') {
                const subject = readSubject(value);
                // a form nothing publishes any more (D-E37) is refused whatever the field says
                const allowed =
                    subject &&
                    subject.form !== 'players' &&
                    (field.subjectForms.length === 0 ||
                        field.subjectForms.includes(subject.form));

                if (!subject) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: not something this editor can read`,
                    });
                } else if (!allowed) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label} cannot be ${formWord(subject.form)}; it takes ${field.subjectForms.map(formWord).join(', ')}`,
                    });
                } else if (
                    subject.form === 'binding' &&
                    !bindingsFor(offered, field.bindingKinds).some(
                        option => option.name === subject.name,
                    )
                ) {
                    problems.push({
                        nodeKey: node.key,
                        message: `${field.label}: nothing before this produces ${subject.name}`,
                    });
                }
            }
        }
    }

    return problems;
};
