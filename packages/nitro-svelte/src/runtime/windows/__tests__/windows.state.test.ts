import { describe, expect, it } from 'vitest';

import { WindowsState } from '../windows.state.svelte';

describe('window stacking', () => {
    it('opens each window above the previously active window', () => {
        const windows = new WindowsState();

        windows.show('catalog');
        windows.show('navigator');
        windows.toggle('inventory');

        expect(windows.zIndexOf('navigator')).toBeGreaterThan(
            windows.zIndexOf('catalog'),
        );
        expect(windows.zIndexOf('inventory')).toBeGreaterThan(
            windows.zIndexOf('navigator'),
        );
    });

    it('raises an already open window without mounting it twice', () => {
        const windows = new WindowsState();

        windows.show('catalog');
        windows.show('navigator');
        windows.show('catalog');

        expect(windows.zIndexOf('catalog')).toBeGreaterThan(
            windows.zIndexOf('navigator'),
        );
        expect(windows.visible).toEqual(['catalog', 'navigator']);
    });

    it('raises reopened windows and preserves toggle-to-close', () => {
        const windows = new WindowsState();

        windows.show('catalog');
        windows.show('navigator');
        windows.toggle('catalog');
        expect(windows.isVisible('catalog')).toBe(false);

        windows.toggle('catalog');
        expect(windows.zIndexOf('catalog')).toBeGreaterThan(
            windows.zIndexOf('navigator'),
        );

        windows.hide('navigator');
        windows.show('inventory');
        windows.show('navigator');
        expect(windows.zIndexOf('navigator')).toBeGreaterThan(
            windows.zIndexOf('inventory'),
        );
    });

    it('keeps activated panels below modals and tooltips', () => {
        const windows = new WindowsState();

        windows.show('catalog');
        windows.show('navigator');
        windows.bringToFront('catalog');

        expect(windows.zIndexOf('catalog')).toBeGreaterThan(
            windows.zIndexOf('navigator'),
        );
        expect(windows.overlayZIndex).toBeGreaterThan(windows.zIndexOf('catalog'));
        expect(windows.modalZIndex).toBeGreaterThan(windows.overlayZIndex);
        expect(windows.tooltipZIndex).toBeGreaterThan(windows.modalZIndex);
    });
});
