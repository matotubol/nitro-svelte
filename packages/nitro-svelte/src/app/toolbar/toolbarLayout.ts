import { barLayout, toolbarIcons } from './toolbarLayout.generated';

export type ToolbarIconId = keyof typeof toolbarIcons;
type ToolbarRegion = (typeof toolbarIcons)[ToolbarIconId];
export type ToolbarMode = 'VISIBLE_ROOM' | 'VISIBLE_HOTEL' | 'VISIBLE_NOOB';

export interface ToolbarOptions {
    builder: boolean;
    games: boolean;
    stories: boolean;
    camera: boolean;
    wired: boolean;
}

function visible(
    icon: ToolbarRegion,
    mode: ToolbarMode,
    collapsed: boolean,
    options: ToolbarOptions,
) {
    const tags: readonly string[] = icon.visibility;
    if (icon.id === 'CAMERA') return mode !== 'VISIBLE_HOTEL' && options.camera;
    if (icon.id === 'WIRED_MENU') return mode !== 'VISIBLE_HOTEL' && options.wired;
    return (
        tags.includes(collapsed ? 'VISIBLE_COLLAPSED' : mode) &&
        (icon.id !== 'GAMES' || options.games) &&
        (icon.id !== 'STORIES' || options.stories) &&
        (icon.id !== 'BUILDER' || collapsed || options.builder)
    );
}

// BottomBarLeft snapshots the two boxsizer layouts. Surviving icons slide
// between slots while disappearing icons fade at their expanded positions.
export function arrangeToolbar(
    mode: ToolbarMode,
    collapsed: boolean,
    options: ToolbarOptions,
) {
    let expandedX: number = barLayout.itemsX;
    let collapsedX: number = barLayout.itemsX;
    let count = 0;
    const slots = [];
    for (const icon of Object.values(toolbarIcons)) {
        const expanded = visible(icon, mode, false, options);
        const compact = visible(icon, mode, true, options);
        if (!expanded && !compact) continue;
        const shown = collapsed ? compact : expanded;
        const x = compact && (collapsed || !expanded) ? collapsedX : expandedX;
        slots.push({ icon, x, shown });
        if (shown) count++;
        if (expanded) expandedX += icon.width + barLayout.spacing;
        if (compact) collapsedX += icon.width + barLayout.spacing;
    }
    const dividerX = collapsed ? collapsedX : expandedX;
    // The friend bar sizes against the whole toolbar window. Chat uses the
    // divider, or the controller's fixed 185px reservation when collapsed.
    return {
        slots,
        dividerX,
        chatClearance: collapsed ? 185 : dividerX,
        windowWidth:
            toolbarIcons.NAVIGATOR.width * (count + (collapsed ? 2 : 3)) + 10 + 150,
    };
}

// RoomChatInputView.updatePosition, measured to the 38px input row.
export const TOOLBAR_LAYOUT = {
    chatWidth: 471,
    chatInlineBottom: 6,
    chatRaisedBottom: 62,
} as const;

export function chatDock(viewportWidth: number, leftWidth: number, rightWidth: number) {
    const width = Math.min(TOOLBAR_LAYOUT.chatWidth, Math.max(0, viewportWidth - 24));
    const center = (viewportWidth - width) / 2;
    const fits =
        viewportWidth - leftWidth - rightWidth > width + 12 &&
        center >= leftWidth + 112 &&
        center + width <= viewportWidth - rightWidth;
    return {
        width,
        left: Math.max(12, center),
        bottom: fits
            ? TOOLBAR_LAYOUT.chatInlineBottom
            : TOOLBAR_LAYOUT.chatRaisedBottom,
    };
}
