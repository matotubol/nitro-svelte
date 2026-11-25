const BASE_FRAME_Z_INDEX = 100;

/** Windows FeatureHost mounts from the registry — app/features/registry.ts must cover exactly these. */
export type FeatureWindowName =
    | 'achievements'
    | 'roomSettings'
    | 'clothing'
    | 'avatarEditor'
    | 'catalog'
    | 'hcCenter'
    | 'inventory'
    | 'navigator'
    | 'wired';

/** Panels that mount themselves and only borrow open/close + stacking. Owner in the comment. */
export type PanelWindowName = 'roomInfostand'; // features/room/infostand

/** Every name windows.visible may hold. A typo is a compile error, not a window that silently never opens. */
export type WindowName = FeatureWindowName | PanelWindowName;

/*
 * Floating-window manager: which windows are open and their stacking order.
 * App-scoped on purpose — a reconnect shouldn't close the player's windows.
 * One id space: a FloatingPanel's id IS its window name, so open/close and the
 * z-stack key on the same union. A window that opens several panels at once (the
 * wired editor's dialogs) keys their stacking on an instance beside the name; the
 * instances are the owning feature's business, never names of their own.
 */
export class WindowsState {
    visible: WindowName[] = $state([]);

    /** windows whose toolbar icon carries a mark until they are opened */
    private badged: WindowName[] = $state([]);

    private topZIndex = $state(BASE_FRAME_Z_INDEX);
    private topKey: string | undefined = $state(undefined);
    private zIndexByKey: Record<string, number> = $state({});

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
        else this.show(name);
    }

    show(name: WindowName): void {
        if (this.visible.indexOf(name) === -1) this.visible.push(name);
        this.bringToFront(name);
    }

    hide(name: WindowName): void {
        const index = this.visible.indexOf(name);

        if (index >= 0) this.visible.splice(index, 1);
    }

    bringToFront(id: WindowName, instance?: string): void {
        const key = stackKey(id, instance);

        if (this.topKey === key) return;

        this.topZIndex += 1;
        this.topKey = key;
        this.zIndexByKey[key] = this.topZIndex;
    }

    zIndexOf(id: WindowName, instance?: string): number {
        return this.zIndexByKey[stackKey(id, instance)] ?? BASE_FRAME_Z_INDEX;
    }

    /*
     * Modals sit above every window, whatever the stack has grown to. Derived rather
     * than a constant: bringToFront() has no ceiling, so any fixed number is one long
     * session away from being wrong.
     */
    get modalZIndex(): number {
        return this.topZIndex + 1;
    }

    /** Tooltips sit above the modals too — they annotate whatever is frontmost. */
    get tooltipZIndex(): number {
        return this.topZIndex + 2;
    }
}

const stackKey = (id: WindowName, instance: string | undefined): string =>
    instance === undefined ? id : `${id}/${instance}`;

export const windows = new WindowsState();
