type ObjectAnchor = { x: number; y: number; top: number; height: number };
type Size = { width: number; height: number };
type StableAnchor = { x: number; top: number; bottom: number };

/** The instant-request widget follows the centre of the sprite bounds and holds still while pressed or hovered. */
export class FriendRequestPosition {
    private point?: { x: number; y: number };
    reset() {
        this.point = undefined;
    }
    place(bounds: { x: number; y: number; width: number }, size: Size, held: boolean) {
        if (!held || !this.point) {
            const x = bounds.x + (bounds.width - size.width) / 2,
                y = bounds.y - size.height + 10;
            const last = this.point;
            this.point =
                last && Math.hypot(last.x - x, last.y - y) > 5
                    ? {
                          x: Math.trunc((last.x + x) / 2),
                          y: Math.trunc((last.y + y) / 2),
                      }
                    : { x: Math.trunc(x), y: Math.trunc(y) };
        }
        return { ...this.point, pointer: size.width / 2, direction: 'down' as const };
    }
}

const BELOW_GAP = 8;
// AvatarContextInfoButtonView keeps the maximum of the last 25 sprite heights.
// When a tall pose expires, the remembered height falls at most three pixels per frame.
export class AvatarHeadPosition {
    private readonly samples: number[] = [];
    private cursor = 0;
    private maximum = -Infinity;
    reset() {
        this.samples.length = 0;
        this.cursor = 0;
        this.maximum = -Infinity;
    }
    top(object: Pick<ObjectAnchor, 'y' | 'top' | 'height'>): number {
        this.samples[this.cursor] = object.y - object.top;
        this.cursor = (this.cursor + 1) % 25;
        this.maximum = Math.max(...this.samples, this.maximum - 3);
        return Math.max(
            object.y - this.maximum,
            object.top - Math.trunc(object.height * 0.05),
        );
    }
}

export class RoomObjectMenuPosition {
    private readonly head = new AvatarHeadPosition();
    private stableAnchor: StableAnchor | undefined;
    reset() {
        this.head.reset();
        this.stableAnchor = undefined;
    }
    place(
        object: ObjectAnchor,
        menu: Size,
        viewport: Size,
        hovered = false,
    ): { x: number; y: number; pointer: number; direction: 'up' | 'down' } {
        if (!hovered || !this.stableAnchor) {
            this.stableAnchor = {
                x: object.x,
                top: this.head.top(object) - 10,
                bottom: object.top + object.height,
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
