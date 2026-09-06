// bottom_bar_left.xml, bottom_background_border.xml and RoomChatInputView.updatePosition.
export const TOOLBAR_LAYOUT = {
    backgroundHeight: 54,
    backgroundOverflow: 3,
    iconsHeight: 46,
    iconWidth: 45,
    iconGap: 8,
    chatWidth: 471,
    chatHeight: 38,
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
