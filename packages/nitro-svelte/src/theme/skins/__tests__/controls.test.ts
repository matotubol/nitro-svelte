import { describe, expect, it } from 'vitest';

import { resolveSkinState, SKINS, skinBindings, skinVariables } from '../controls';
import { themeVariables } from '#base/theme/selection';

describe('skin interaction resolution', () => {
    it('uses the original shiny artwork and white caption for thick button style 6', () => {
        expect(SKINS.buttonThick[6].states).toEqual(SKINS.buttonThick[3].states);
        expect(SKINS.buttonThick[6].textColor).toBe('#ffffff');
    });
    const states = {
        default: 'idle',
        hovering: 'hover',
        pressed: 'press',
        selected: 'selection',
        disabled: 'disabled',
    };

    it('prioritizes disabled artwork over selection and selection over pointer states', () => {
        expect(resolveSkinState(states, 'disabled', true)).toBe('disabled');
        expect(resolveSkinState(states, 'hovering', true)).toBe('selection');
        expect(resolveSkinState(states, 'pressed')).toBe('selection');
        expect(resolveSkinState(states, 'hovering')).toBe('hover');
    });

    it('preserves selected tabs when their skin has no disabled artwork', () => {
        const tab = SKINS.tabButton[1];
        expect(resolveSkinState(tab.states, 'disabled', true)).toBe(
            tab.states.selected,
        );
        expect(resolveSkinState(tab.states, 'disabled')).toBe(tab.states.default);
    });

    it('falls back to default for missing states without inventing pressed art', () => {
        const button = SKINS.button[1];
        expect(resolveSkinState(button.states, 'pressed')).toBe(button.states.default);
        expect(resolveSkinState(button.states, 'default', true)).toBe(
            button.states.default,
        );
        expect(resolveSkinState({ default: 'idle' }, 'hovering')).toBe('idle');
        expect(resolveSkinState(SKINS.button[2].states, 'pressed')).toBe(
            SKINS.button[2].states.pressed,
        );
    });
});

describe('inherited skin variables', () => {
    it('keeps container-button style 5 distinct from the thin text-button skin', () => {
        const style = skinVariables('containerButton', 5);
        expect(style).toContain('/containerbutton/4-default.png');
        expect(style).toContain('6 6 7 6 fill');
        expect(style).not.toContain('--button-3-default-src');
    });
    it('writes complete family values, including resets for a nested non-pill skin', () => {
        expect(skinVariables('tabButton', 3)).toContain(
            '--skin-tab-button-max-height:32px',
        );
        const nested = skinVariables('tabButton', 1);
        expect(nested).toContain('--skin-tab-button-max-height:none');
        expect(nested).toContain('--skin-tab-button-width:5px 5px 0px 5px');
        expect(nested).not.toContain('--skin-button-');
    });

    it('binds local component properties to their own family with standalone defaults', () => {
        expect(skinBindings('button')).toContain(
            '--skin-default-image:var(--skin-button-default-image,var(--button-0-default-src))',
        );
        expect(skinBindings('tabButton')).toContain(
            '--skin-width:var(--skin-tab-button-width,5px 5px 0px 5px)',
        );
    });

    it('keeps hover and pressed feedback on selected buttons without selection art', () => {
        const button = skinVariables('button', 2);
        expect(button).toContain(
            '--skin-button-selected-hover-image:var(--button-2-hovering-src)',
        );
        expect(button).toContain(
            '--skin-button-selected-pressed-image:var(--button-2-pressed-src)',
        );
        const tab = skinVariables('tabButton', 1);
        expect(tab).toContain(
            '--skin-tab-button-selected-hover-image:var(--tabbutton-1-selected-src)',
        );
        expect(tab).toContain(
            '--skin-tab-button-selected-pressed-image:var(--tabbutton-1-selected-src)',
        );
    });

    it('leaves unrequested families inherited and supports numeric zero', () => {
        expect(themeVariables({})).toBe('');
        expect(themeVariables({ button: 0 })).toBe(skinVariables('button', 0));
        expect(themeVariables({ tabButton: 2 })).toBe(skinVariables('tabButton', 2));
        expect(themeVariables({ button: 1, tabButton: 3 })).toBe(
            `${skinVariables('button', 1)};${skinVariables('tabButton', 3)}`,
        );
    });

    it('shares the white tab artwork without aliasing black or pill geometry', () => {
        expect(skinVariables('tabButton', 2)).toBe(skinVariables('tabButton', 0));
        expect(skinVariables('tabButton', 1)).toContain(
            '--skin-tab-button-text-color:#ffffff',
        );
        expect(skinVariables('tabButton', 3)).toContain(
            '--skin-tab-button-slice:0 9 0 9 fill',
        );
    });
});
