type ObjectAnchor = { x: number; y: number; top: number; height: number };
type Size = { width: number; height: number };
type StableAnchor = { x: number; top: number; bottom: number };

const BELOW_GAP = 8;
const ATTACHMENT_INSET = 25;
const DEADBAND = 3;
const RESPONSE_MS = 120;

/** Screen-space UI placement; room projection remains entirely in the renderer. */
export class RoomObjectMenuPosition {
    private filteredTop: number | undefined;
    private filteredBottom: number | undefined;
    private previousTime: number | undefined;
    private stableAnchor: StableAnchor | undefined;

    reset(): void {
        this.filteredTop = undefined;
        this.filteredBottom = undefined;
        this.previousTime = undefined;
        this.stableAnchor = undefined;
    }

    place(
        object: ObjectAnchor,
        menu: Size,
        viewport: Size,
        nowMs: number,
        hovered = false,
    ): { x: number; y: number; pointer: number; direction: 'up' | 'down' } {
        const elapsed =
            this.previousTime === undefined
                ? 0
                : Math.max(0, nowMs - this.previousTime);
        this.previousTime = nowMs;
        const blend = 1 - Math.exp(-elapsed / RESPONSE_MS);
        const filter = (previous: number | undefined, value: number): number => {
            if (previous === undefined) return value;
            const difference = value - previous;
            if (Math.abs(difference) <= DEADBAND) return previous;
            return previous + (difference - Math.sign(difference) * DEADBAND) * blend;
        };
        // Filter only sprite shape relative to the stable renderer anchor. Camera
        // and walking translation must reach the DOM immediately, without lag.
        // AvatarContextInfoButtonView.getOffset moves tall-object menus 25px into
        // the visualization bounds. Those bounds include all current sprites,
        // rather than being an exact visible head outline.
        const attachmentInset = object.height > 50 ? ATTACHMENT_INSET : 0;
        this.filteredTop = filter(
            this.filteredTop,
            object.top - object.y + attachmentInset,
        );
        this.filteredBottom = filter(
            this.filteredBottom,
            object.top + object.height - object.y,
        );
        if (!hovered || !this.stableAnchor) {
            this.stableAnchor = {
                x: object.x,
                top: object.y + this.filteredTop,
                bottom: object.y + this.filteredBottom,
            };
        }
        // Hover freezes the object anchor, not the menu's top-left corner. A taller
        // submenu therefore grows upward even while the pointer is over the menu.
        const anchor = this.stableAnchor;
        const above = anchor.top - menu.height;
        const below = anchor.bottom + BELOW_GAP;
        const useBelow = above < 0 && below + menu.height <= viewport.height;
        const x = Math.max(
            0,
            Math.min(anchor.x - menu.width / 2, viewport.width - menu.width),
        );
        const y = Math.max(
            0,
            Math.min(useBelow ? below : above, viewport.height - menu.height),
        );
        const pointerInset = Math.min(13, menu.width / 2);
        return {
            x: Math.round(x),
            y: Math.round(y),
            pointer: Math.max(
                pointerInset,
                Math.min(menu.width - pointerInset, anchor.x - x),
            ),
            direction: useBelow ? 'up' : 'down',
        };
    }
}
