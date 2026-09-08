import { connectionScope } from '#base/runtime/session/scopes';

export type ToolbarMenuName = 'me' | 'progression';
export type ToolbarSide = 'left' | 'right';

/*
 * Toolbar chrome state: shell state, not a game domain, so it lives with the toolbar.
 * The open menu is ONE nullable enum rather than a boolean per menu, so the mutual
 * exclusion is structural and cannot drift.
 */
export class ToolbarState {
    openMenu: ToolbarMenuName | null = $state(null);
    collapsed: Record<ToolbarSide, boolean> = $state({ left: false, right: false });

    constructor() {
        // collapse is a user preference and outlives a reconnect; an open popup is
        // transient, and a new session should not inherit one from the previous
        connectionScope.onReset(() => this.closeMenu());
    }

    isMenuOpen(name: ToolbarMenuName): boolean {
        return this.openMenu === name;
    }

    toggleMenu(name: ToolbarMenuName): void {
        this.openMenu = this.openMenu === name ? null : name;
    }

    closeMenu(): void {
        this.openMenu = null;
    }

    isCollapsed(side: ToolbarSide): boolean {
        return this.collapsed[side];
    }

    toggleSide(side: ToolbarSide): void {
        this.collapsed[side] = !this.collapsed[side];

        // collapsing slides the triggers out from under an open popup (and hides
        // the progression icon outright), so nothing stays anchored to a ghost
        this.closeMenu();
    }
}

export const toolbar = new ToolbarState();
