import type { WiredNodeCategory, WiredNodeKind } from './wiredVocabulary';

/*
 * The five families of the script, one colour, one glyph and one word each and nothing
 * else iconic (D-E8, D-E24). A node's family is its kind; the chooser's tabs are the same
 * five; the word is what a block says at its left edge so a script reads as a sentence.
 */

export type WiredFamily = 'trigger' | 'check' | 'selection' | 'effect' | 'flow';

export type WiredFamilyStyle = {
    readonly colour: string;
    /** one character drawn on the chooser's tab */
    readonly glyph: string;
    /** the word at a block's left edge */
    readonly word: string;
    readonly wordKey: string;
    /** the chooser tab heading, English fallback */
    readonly label: string;
    readonly labelKey: string;
    /** what an add slot offers */
    readonly addLabel: string;
    readonly addKey: string;
};

export const FAMILY_STYLES: Readonly<Record<WiredFamily, WiredFamilyStyle>> = {
    trigger: {
        colour: '#fba800',
        glyph: '!',
        word: 'when',
        wordKey: 'wired.word.when',
        label: 'Triggers',
        labelKey: 'wired.family.triggers',
        addLabel: 'Add a trigger',
        addKey: 'wired.add.trigger',
    },
    check: {
        colour: '#4aa3ff',
        glyph: '?',
        word: 'only if',
        wordKey: 'wired.word.onlyif',
        label: 'Checks',
        labelKey: 'wired.family.checks',
        addLabel: 'Add a check',
        addKey: 'wired.add.check',
    },
    selection: {
        colour: '#b57bff',
        glyph: '#',
        word: 'using',
        wordKey: 'wired.word.using',
        label: 'Selections',
        labelKey: 'wired.family.selections',
        addLabel: 'Add a selection',
        addKey: 'wired.add.selection',
    },
    effect: {
        colour: '#5aa437',
        glyph: '>',
        word: 'then',
        wordKey: 'wired.word.then',
        label: 'Effects',
        labelKey: 'wired.family.effects',
        addLabel: 'Add an effect',
        addKey: 'wired.add.effect',
    },
    flow: {
        colour: '#9aa4b0',
        glyph: '~',
        word: 'wait',
        wordKey: 'wired.word.wait',
        label: 'Flow',
        labelKey: 'wired.family.flow',
        addLabel: 'Add a pause',
        addKey: 'wired.add.flow',
    },
};

/** The chooser's tabs, in reading order. */
export const FAMILIES: readonly WiredFamily[] = ['trigger', 'check', 'selection', 'effect', 'flow'];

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

/** Which chooser tab a category sits under. */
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
