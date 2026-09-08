import {
    type SkinFamily,
    type SkinVariant,
    skinVariables,
} from '#base/theme/skins/controls';
import { type ScrollbarVariant, scrollbarVariables } from '#base/theme/skins/scrollbar';

export type SkinSelection = { [F in SkinFamily]?: SkinVariant<F> } & {
    scrollbar?: ScrollbarVariant;
};

export const themeVariables = (selection: SkinSelection): string =>
    [
        selection.groupButton !== undefined
            ? skinVariables('groupButton', selection.groupButton)
            : '',
        selection.containerButton !== undefined
            ? skinVariables('containerButton', selection.containerButton)
            : '',
        selection.buttonThick !== undefined
            ? skinVariables('buttonThick', selection.buttonThick)
            : '',
        selection.button !== undefined ? skinVariables('button', selection.button) : '',
        selection.tabButton !== undefined
            ? skinVariables('tabButton', selection.tabButton)
            : '',
        selection.scrollbar !== undefined
            ? scrollbarVariables(selection.scrollbar)
            : '',
    ]
        .filter(Boolean)
        .join(';');
