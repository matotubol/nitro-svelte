import type { WiredNodeCategory, WiredNodeKind } from './wiredVocabulary';

/*
 * The five families of the board, one colour and one glyph each and nothing else iconic
 * (D-E8, D-E24). A node's family is its kind; the chooser's tabs are the same five.
 */

export type WiredFamily = 'trigger' | 'check' | 'selection' | 'effect' | 'flow';

export type WiredFamilyStyle = {
    readonly colour: string;
    /** one character drawn in the family band */
    readonly glyph: string;
    /** the column or tab heading, English fallback */
    readonly label: string;
    readonly labelKey: string;
    /** what the add slot at the foot of the column offers */
    readonly addLabel: string;
    readonly addKey: string;
};

export const FAMILY_STYLES: Readonly<Record<WiredFamily, WiredFamilyStyle>> = {
    trigger: {
        colour: '#fba800',
        glyph: '!',
        label: 'When',
        labelKey: 'wired.column.when',
        addLabel: 'Add a trigger',
        addKey: 'wired.add.trigger',
    },
    check: {
        colour: '#4aa3ff',
        glyph: '?',
        label: 'Only if',
        labelKey: 'wired.column.onlyif',
        addLabel: 'Add a check',
        addKey: 'wired.add.check',
    },
    selection: {
        colour: '#b57bff',
        glyph: '#',
        label: 'Using',
        labelKey: 'wired.column.using',
        addLabel: 'Add a selection',
        addKey: 'wired.add.selection',
    },
    effect: {
        colour: '#5aa437',
        glyph: '>',
        label: 'Then',
        labelKey: 'wired.column.then',
        addLabel: 'Add an effect',
        addKey: 'wired.add.effect',
    },
    flow: {
        colour: '#9aa4b0',
        glyph: '~',
        label: 'Flow',
        labelKey: 'wired.column.flow',
        addLabel: 'Add a pause',
        addKey: 'wired.add.flow',
    },
};

/** The four columns of the board, in the order the program reads. */
export const COLUMN_FAMILIES: readonly WiredFamily[] = ['trigger', 'check', 'selection', 'effect'];

export const familyOfKind = (kind: WiredNodeKind | undefined): WiredFamily => {
    switch (kind) {
        case 'Trigger':
            return 'trigger';
        case 'Condition':
            return 'check';
        case 'Selector':
            return 'selection';
        case 'Control':
            return 'flow';
        default:
            return 'effect';
    }
};

/** Which chooser tab a category sits under; flow control shares the effect tab as a sub-heading. */
export const familyOfCategory = (category: WiredNodeCategory): WiredFamily => {
    switch (category) {
        case 'Triggers':
            return 'trigger';
        case 'Conditions':
            return 'check';
        case 'Selectors':
            return 'selection';
        case 'Control':
            return 'flow';
        default:
            return 'effect';
    }
};

/** The column a family's nodes are drawn in; flow control shares the effects' column. */
export const columnOfFamily = (family: WiredFamily): WiredFamily =>
    family === 'flow' ? 'effect' : family;
