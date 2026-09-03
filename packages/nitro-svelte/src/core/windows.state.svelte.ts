const BASE_FRAME_Z_INDEX = 100;

/** Windows FeatureHost mounts from the registry â€” features/registry.ts must cover exactly these. */
export type FeatureWindowName = 'catalog' | 'inventory' | 'navigator';

/** Windows that float as a band over the canvas instead of a panel — features/registry.ts OVERLAY must cover exactly these. */
export type OverlayWindowName = 'wired';

/** Panels that mount themselves and only borrow open/close + stacking. Owner in the comment. */
export type PanelWindowName = 'roomInfostand'; // features/room/widgets infostand

/** Every name windows.visible may hold. A typo is a compile error, not a window that silently never opens. */
export type WindowName = FeatureWindowName | OverlayWindowName | PanelWindowName;

/*
 * Floating-window manager: which windows are open and their stacking order.
 * App-scoped on purpose â€” a reconnect shouldn't close the player's windows.
 * One id space: a FloatingPanel's id IS its window name, so open/close and the
 * z-stack key on the same union.
 */
export class WindowsState {
    visible: WindowName[] = $state([]);

    /**
     * How much of the screen's bottom an overlay band occupies above the toolbar, in px,
     * so chrome anchored there (the chat input) can lift itself out from under it.
     */
    bottomInset = $state(0);

    /** windows whose toolbar icon carries a mark until they are opened */
    private badged: WindowName[] = $state([]);

    private topZIndex = $state(BASE_FRAME_Z_INDEX);
    private topId: WindowName | undefined = $state(undefined);
    private zIndexById: Partial<Record<WindowName, number>> = $state({});

    /** An overlay band reports what it covers; zero when none is open. */
    setBottomInset(px: number): void {
        this.bottomInset = px;
    }

    /** Something happened in a closed window worth a mark on its toolbar icon. */
    setBadge(name: WindowName, on: boolean): void {
        const index = this.badged.indexOf(name);

        if (on && index < 0) this.badged.push(name);
        else if (!on && index >= 0) this.badged.splice(index, 1);
    }

    hasBadge(name: WindowName): boolean {
        return this.badged.includes(name);
    }

    isVisible(name: WindowName): boolean {
        return this.visible.includes(name);
    }

    toggle(name: WindowName): void {
        const index = this.visible.indexOf(name);

        if (index >= 0) this.visible.splice(index, 1);
        else this.visible.push(name);
    }

    show(name: WindowName): void {
        if (this.visible.indexOf(name) === -1) this.visible.push(name);
    }

    hide(name: WindowName): void {
        const index = this.visible.indexOf(name);

        if (index >= 0) this.visible.splice(index, 1);
    }

    bringToFront(id: WindowName): void {
        if (this.topId === id) return;

        this.topZIndex += 1;
        this.topId = id;
        this.zIndexById[id] = this.topZIndex;
    }

    zIndexOf(id: WindowName): number {
        return this.zIndexById[id] ?? BASE_FRAME_Z_INDEX;
    }

    /*
     * Modals sit above every window, whatever the stack has grown to. Derived rather
     * than a constant: bringToFront() has no ceiling, so any fixed number is one long
     * session away from being wrong.
     */
    get modalZIndex(): number {
        return this.topZIndex + 1;
    }

    /** Tooltips sit above the modals too â€” they annotate whatever is frontmost. */
    get tooltipZIndex(): number {
        return this.topZIndex + 2;
    }
}

export const windows = new WindowsState();
