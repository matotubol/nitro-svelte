import type { ChatLocation } from './chat.state.svelte';
import { attraction, solveCollisions, type ChatCollider } from './chatCollision';

/** What a bubble needs from the room, behind an interface so the layout runs headless.
 *  Every coordinate is canvas space, which in this client is also viewport space. */
export type ChatAnchors = {
    /** Canvas x of a frozen tile, pan and zoom included. Undefined with no room. */
    tileScreenX(location: ChatLocation): number | undefined;
    /** Canvas x of the live speaker; undefined once they have walked out. */
    speakerScreenX(objectId: number): number | undefined;
};

/** The only DOM the flow touches. Structural rather than `HTMLElement` so a node test
 *  can hand it two plain objects and read the transforms back out. */
export type BubbleElements = {
    readonly root: {
        readonly offsetWidth: number;
        readonly offsetHeight: number;
        readonly style: { transform: string; visibility: string };
    };
    /** The tail. Absent on anonymous styles, which draw none. */
    readonly tail:
        | {
              readonly offsetTop?: number;
              readonly offsetHeight?: number;
              readonly style: { left: string };
          }
        | undefined;
};

export type BubbleInsert = {
    id: number;
    objectId: number;
    location: ChatLocation | undefined;
    /** `pointerXMargins`: how close to each edge the tail may slide, per style. */
    pointerMargins: readonly [number, number];
    elements: BubbleElements;
    insets?: readonly [number, number, number, number];
    system?: boolean;
};

export type ChatFlowSettings = { mode: number; scrollUpFrequency: number };

const GLIDE_MS = 150;
const clamp = (value: number, min: number, max: number): number =>
    Math.min(Math.max(value, min), max);

type FlowBubble = BubbleInsert &
    ChatCollider & {
        anchorX: number;
        bodyWidth: number;
        drawnX: number;
        drawnY: number;
        fromX: number;
        fromY: number;
        targetX: number;
        targetY: number;
        moveAt: number;
        bornAt: number;
        warp: boolean;
    };

/** AS3 ChatFlowStage simulation and PooledChatBubble interpolation. All positions stay
 * outside Svelte reactivity; DOM sizes are read only on attachment or remeasurement. */
export class ChatBubbleFlow {
    private readonly bubbles: FlowBubble[] = [];
    private readonly spacers: (ChatCollider & { bornAt: number })[] = [];
    private viewportWidth = 0;
    private viewportHeight = 0;
    private fontScale = 1;
    private now = 0;
    private lastFrameAt: number | undefined;
    private lastScrollAt = 0;
    private lastCleanupAt = 0;
    private lineByLine = false;
    private scrollInterval = 6000;

    constructor(
        private readonly anchors: ChatAnchors,
        private readonly onRecycle: (ids: readonly number[]) => void,
    ) {}

    get size(): number {
        return this.bubbles.length;
    }

    configure(settings: ChatFlowSettings): void {
        this.lineByLine = settings.mode === 1;
        if (!this.lineByLine) this.spacers.length = 0;
        this.scrollInterval = [3000, 6000, 12000][settings.scrollUpFrequency] ?? 6000;
    }

    resize(width: number, height: number): void {
        const previous = this.birthLine();
        this.viewportWidth = width;
        this.viewportHeight = height;
        const delta = this.birthLine() - previous;
        for (const spacer of this.spacers) spacer.y += delta;
        for (const bubble of this.bubbles) {
            bubble.y += delta;
            bubble.warp = true;
        }
    }

    add(insert: BubbleInsert): void {
        const anchorX =
            (insert.location ? this.anchors.tileScreenX(insert.location) : undefined) ??
            this.viewportWidth / 2;
        const bodyWidth = insert.elements.root.offsetWidth;
        const [insetLeft, , insetRight] = insert.insets ?? [0, 0, 0, 0];
        const width = Math.max(1, bodyWidth - insetLeft - insetRight);
        const x = anchorX - width / 2;
        const y = this.birthLine();
        const bubble: FlowBubble = {
            ...insert,
            width,
            height: this.measureHeight(insert),
            bodyWidth,
            x,
            y,
            wideOffset: -(240 - width) / 2,
            fullHeight: false,
            anchorX,
            drawnX: x,
            drawnY: y,
            fromX: x,
            fromY: y,
            targetX: Math.trunc(x),
            targetY: Math.trunc(y),
            moveAt: this.now,
            bornAt: this.now,
            warp: false,
        };
        if (!this.lineByLine) {
            for (let step = 0; step < 10; step++) {
                bubble.x +=
                    this.bubbles.reduce(
                        (sum, other) => sum + attraction(bubble, other, 60, 40),
                        0,
                    ) * 0.9;
            }
            const constrained = clamp(bubble.x, anchorX - width + 15, anchorX - 15);
            if (width < 240)
                bubble.wideOffset = clamp(
                    bubble.wideOffset + bubble.x - constrained,
                    -(240 - width),
                    0,
                );
            bubble.x += (constrained - bubble.x) * 0.9;
        } else {
            this.lastScrollAt = this.now;
        }
        bubble.drawnX =
            bubble.fromX =
            bubble.targetX =
                Math.trunc(bubble.x - insetLeft);
        bubble.drawnY =
            bubble.fromY =
            bubble.targetY =
                Math.trunc(bubble.y - (insert.insets?.[1] ?? 0));
        insert.elements.root.style.visibility = 'hidden';
        this.bubbles.push(bubble);
    }

    remove(id: number): void {
        const index = this.bubbles.findIndex(bubble => bubble.id === id);
        if (index !== -1) this.bubbles.splice(index, 1);
    }

    clear(): void {
        this.bubbles.length = 0;
        this.spacers.length = 0;
        this.lastScrollAt = this.now;
    }

    dispose(): void {
        this.clear();
    }

    remeasure(fontScale = this.fontScale): void {
        this.fontScale = fontScale;
        for (const bubble of this.bubbles) {
            const [left, , right] = bubble.insets ?? [0, 0, 0, 0];
            bubble.bodyWidth = bubble.elements.root.offsetWidth;
            const width = Math.max(1, bubble.bodyWidth - left - right);
            bubble.x += (bubble.width - width) / 2;
            bubble.width = width;
            bubble.height = this.measureHeight(bubble);
            bubble.wideOffset = -(240 - width) / 2;
        }
    }

    update(now: number): void {
        this.now +=
            this.lastFrameAt === undefined ? 0 : Math.max(0, now - this.lastFrameAt);
        this.lastFrameAt = now;
        for (const bubble of this.bubbles) {
            this.interpolate(bubble);
            const anchorX = bubble.location
                ? this.anchors.tileScreenX(bubble.location)
                : undefined;
            if (anchorX !== undefined && anchorX !== bubble.anchorX) {
                bubble.x += anchorX - bubble.anchorX;
                bubble.anchorX = anchorX;
                bubble.warp = true;
            }
        }
        this.simulate();
        if (this.now - this.lastScrollAt > this.scrollInterval) {
            for (const bubble of this.bubbles) {
                if (!this.lineByLine) {
                    for (const other of this.bubbles) {
                        if (other !== bubble)
                            bubble.x += attraction(bubble, other) * 0.9;
                    }
                }
                bubble.y -= 19;
            }
            for (const spacer of this.spacers) spacer.y -= 19;
            if (this.lineByLine) {
                this.spacers.push({
                    x: this.viewportWidth / 2,
                    y: this.birthLine(),
                    width: 0,
                    height: 19,
                    wideOffset: 0,
                    fullHeight: true,
                    bornAt: this.now,
                });
            }
            this.lastScrollAt = this.now;
            this.simulate();
        }
        for (const bubble of this.bubbles) {
            const x = Math.trunc(bubble.x - (bubble.insets?.[0] ?? 0));
            const y = Math.trunc(bubble.y - (bubble.insets?.[1] ?? 0));
            if (bubble.warp) {
                bubble.drawnX = bubble.fromX = bubble.targetX = x;
                bubble.drawnY = bubble.fromY = bubble.targetY = y;
                bubble.moveAt = this.now;
                bubble.warp = false;
            }
            if (x !== bubble.targetX || y !== bubble.targetY) {
                bubble.fromX = bubble.drawnX;
                bubble.fromY = bubble.drawnY;
                bubble.targetX = x;
                bubble.targetY = y;
                bubble.moveAt = this.now;
            }
            this.draw(bubble);
        }
        // Desktop-clipped lines need full-height wide collision on the next frame.
        const ordered = this.entities();
        ordered.forEach((entity, index) => {
            if (!('elements' in entity)) return;
            const bubble = entity as FlowBubble;
            bubble.fullHeight = false;
            if (
                this.lineByLine &&
                index > 0 &&
                (bubble.drawnX < 85 ||
                    bubble.drawnX > this.viewportWidth - 190 - bubble.bodyWidth)
            ) {
                bubble.fullHeight = true;
                ordered[index - 1].fullHeight = true;
            }
        });
        if (this.now - this.lastCleanupAt > 5000) {
            for (let index = this.spacers.length - 1; index >= 0; index--) {
                if (this.spacers[index].y + this.spacers[index].height < -10)
                    this.spacers.splice(index, 1);
            }
            const ids = this.bubbles
                .filter(bubble => bubble.y + bubble.height < -10)
                .map(bubble => bubble.id);
            for (const id of ids) this.remove(id);
            if (ids.length) this.onRecycle(ids);
            this.lastCleanupAt = this.now;
        }
    }

    private entities(): (ChatCollider & { bornAt: number })[] {
        return [...this.bubbles, ...this.spacers].sort((a, b) => a.bornAt - b.bornAt);
    }

    private simulate(): void {
        solveCollisions(
            this.spacers.length ? this.entities() : this.bubbles,
            this.lineByLine,
        );
    }

    private interpolate(bubble: FlowBubble): void {
        const progress = clamp((this.now - bubble.moveAt) / GLIDE_MS, 0, 1);
        bubble.drawnX = bubble.fromX + (bubble.targetX - bubble.fromX) * progress;
        bubble.drawnY = bubble.fromY + (bubble.targetY - bubble.fromY) * progress;
    }

    private draw(bubble: FlowBubble): void {
        // The original only limits desktop margins in line-by-line mode.
        const left = this.lineByLine
            ? Math.max(
                  85,
                  Math.min(bubble.drawnX, this.viewportWidth - 190 - bubble.bodyWidth),
              )
            : bubble.drawnX;
        bubble.elements.root.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(bubble.drawnY)}px, 0)`;
        if (this.now - bubble.bornAt >= GLIDE_MS)
            bubble.elements.root.style.visibility = 'visible';
        const tail = bubble.elements.tail;
        if (!tail) return;
        const speaker = this.anchors.speakerScreenX(bubble.objectId) ?? bubble.anchorX;
        const [min, right] = bubble.pointerMargins;
        tail.style.left = `${Math.round(clamp(speaker - left, min, Math.max(min, bubble.bodyWidth - right)))}px`;
    }

    private measureHeight(insert: BubbleInsert): number {
        const { elements } = insert;
        const [, top, , bottom] = insert.insets ?? [0, 0, 0, 0];
        // Flash includes the pointer in displayedHeight; the DOM body excludes it.
        const height = Math.max(
            elements.root.offsetHeight,
            (elements.tail?.offsetTop ?? 0) + (elements.tail?.offsetHeight ?? 0),
        );
        return Math.max(
            1,
            (insert.system ? height : Math.min(108 * this.fontScale, height)) -
                10 -
                top -
                bottom,
        );
    }

    private birthLine(): number {
        return this.viewportHeight ? this.viewportHeight * 0.25 : 230;
    }
}
