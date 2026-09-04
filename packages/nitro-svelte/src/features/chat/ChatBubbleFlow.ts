import { TimerBag } from '#base/lib/TimerBag';

import type { ChatLocation } from './chat.state.svelte';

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
    readonly tail: { readonly style: { left: string } } | undefined;
};

export type BubbleInsert = {
    id: number;
    objectId: number;
    location: ChatLocation | undefined;
    /** `pointerXMargins`: how close to each edge the tail may slide, per style. */
    pointerMargins: readonly [number, number];
    elements: BubbleElements;
};

/** `ChatFlowViewer` — lines are born a quarter down the view and climb out of the top. */
const VIEW_BOTTOM_FRACTION = 0.25;
const VIEW_BOTTOM_DEFAULT = 230;

/** `ChatFlowStage.MOVE_UP_AMOUNT_PIXELS` and the `Normal` scroll cadence (2x nitro's). */
const MOVE_UP_PIXELS = 19;
const SCROLL_INTERVAL_MS = 6000;

/**
 * How far a line sits over the one under it, at text size S. Scaled with the text size so
 * every size reads the same — a fixed number is a fifth of a small bubble and a tenth of an
 * XXL one. Tuned so XXL (1.75) lands on ~4px; flash's
 * `ChatBubbleSimulationEntity.VISUALIZATION_OVERLAP_VERTICAL` of 10 does not transfer, since
 * its bubble height counted the tail and ours does not.
 */
export const OVERLAP_VERTICAL = 2.3;

/** `PooledChatBubble.LINEAR_INTERPOLATION_MS` — how long a line takes to reach its slot. */
const GLIDE_MS = 150;

/** Backstop flash has no need for: with render-on-demand, a stalled frame loop would
 *  otherwise freeze a line on screen forever. */
const LIFETIME_MS = 60000;

/** `cleanup()` recycles once the box has fully cleared the top. */
const CLEANUP_Y = -10;

/** Keeps a line that was said next to a wall from hanging half off the canvas. */
const EDGE_MARGIN = 8;

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

type FlowBubble = BubbleInsert & {
    width: number;
    height: number;
    /** Where the stack pass says it belongs; `y` glides toward it. */
    targetY: number;
    y: number;
    /** Last resolved tile projection, held so a line survives its speaker leaving. */
    anchorX: number;
    revealed: boolean;
    expiry: ReturnType<typeof setTimeout> | undefined;
};

/**
 * The bubble column, recomputed on the stage's frame signal. Plain TypeScript: positions
 * never round-trip through reactivity (CLAUDE.md rule 6).
 *
 * A stack, not flash's free-flow solver. Two things carry over from flash because they
 * are what make bubbles feel attached: the body is pinned to the TILE the line was said
 * on and re-projected every frame, and the tail is aimed at the LIVE speaker.
 */
export class ChatBubbleFlow {
    private readonly bubbles: FlowBubble[] = [];
    private readonly timers = new TimerBag();
    private readonly anchors: ChatAnchors;
    private readonly onRecycle: (ids: readonly number[]) => void;

    private viewportWidth = 0;
    private viewportHeight = 0;
    /** The player's text size; the overlap rides it so every size stacks alike. */
    private fontScale = 1;
    private lastFrameAt = 0;
    private scroll: ReturnType<typeof setInterval> | undefined;

    constructor(anchors: ChatAnchors, onRecycle: (ids: readonly number[]) => void) {
        this.anchors = anchors;
        this.onRecycle = onRecycle;
    }

    get size(): number {
        return this.bubbles.length;
    }

    /** Cached by the caller from a ResizeObserver: the flow never reads layout itself. */
    resize(width: number, height: number): void {
        this.viewportWidth = width;
        this.viewportHeight = height;

        this.restack();
        this.settle();
    }

    add(insert: BubbleInsert): void {
        const bubble: FlowBubble = {
            ...insert,
            width: insert.elements.root.offsetWidth,
            height: insert.elements.root.offsetHeight,
            // POSITIVE_INFINITY lets the stack pass' "never move down" clamp place it
            targetY: Number.POSITIVE_INFINITY,
            y: 0,
            anchorX: this.viewportWidth / 2,
            revealed: false,
            expiry: undefined,
        };

        bubble.expiry = this.timers.timeout(() => {
            bubble.expiry = undefined;

            this.recycle([bubble.id]);
        }, LIFETIME_MS);

        this.bubbles.push(bubble);
        this.restack();
        this.settle();

        this.scroll ??= this.timers.interval(() => this.scrollUp(), SCROLL_INTERVAL_MS);
    }

    /** Idempotent: the owning component calls it on unmount, recycling calls it first. */
    remove(id: number): void {
        const index = this.bubbles.findIndex(bubble => bubble.id === id);

        if (index === -1) return;

        const [bubble] = this.bubbles.splice(index, 1);

        if (bubble.expiry !== undefined) this.timers.clearTimeout(bubble.expiry);

        this.stopScrollWhenEmpty();
        this.restack();
    }

    clear(): void {
        for (const bubble of this.bubbles) {
            if (bubble.expiry !== undefined) this.timers.clearTimeout(bubble.expiry);
        }

        this.bubbles.length = 0;

        this.stopScrollWhenEmpty();
    }

    dispose(): void {
        this.bubbles.length = 0;
        this.scroll = undefined;

        this.timers.disposeAll();
    }

    /** A line measured against a fallback font keeps a wrong width — and therefore a
     *  wrong left edge — forever, so every box is re-read once web fonts land. The text
     *  size arrives here too: it is the other thing that changes every box at once. */
    remeasure(fontScale: number = this.fontScale): void {
        this.fontScale = fontScale;

        for (const bubble of this.bubbles) {
            bubble.width = bubble.elements.root.offsetWidth;
            bubble.height = bubble.elements.root.offsetHeight;
        }

        this.restack();
        this.settle();
    }

    /** The frame pass. Writes only — every read it needs was cached at insert or resize. */
    update(now: number): void {
        if (!this.bubbles.length) {
            this.lastFrameAt = 0;

            return;
        }

        const elapsed = this.lastFrameAt ? now - this.lastFrameAt : GLIDE_MS;
        const step = clamp(elapsed / GLIDE_MS, 0, 1);
        const maxLeft = Math.max(EDGE_MARGIN, this.viewportWidth - EDGE_MARGIN);
        let recycled: number[] | undefined;

        this.lastFrameAt = now;

        for (const bubble of this.bubbles) {
            const remaining = bubble.targetY - bubble.y;

            bubble.y = Math.abs(remaining) < 0.5 ? bubble.targetY : bubble.y + remaining * step;

            const anchorX = bubble.location ? this.anchors.tileScreenX(bubble.location) : undefined;

            if (anchorX !== undefined) bubble.anchorX = anchorX;

            const left = clamp(bubble.anchorX - bubble.width / 2, EDGE_MARGIN, Math.max(EDGE_MARGIN, maxLeft - bubble.width));

            bubble.elements.root.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(bubble.y)}px, 0)`;

            if (!bubble.revealed) {
                bubble.elements.root.style.visibility = 'visible';
                bubble.revealed = true;
            }

            this.aimTail(bubble, left);

            if (bubble.y + bubble.height < CLEANUP_Y) (recycled ??= []).push(bubble.id);
        }

        if (recycled) this.recycle(recycled);
    }

    /** The tail is the only part that tracks the live speaker; once they are gone it
     *  simply stops moving. */
    private aimTail(bubble: FlowBubble, left: number): void {
        const tail = bubble.elements.tail;

        if (!tail) return;

        const speakerX = this.anchors.speakerScreenX(bubble.objectId);

        if (speakerX === undefined) return;

        const [marginLeft, marginRight] = bubble.pointerMargins;
        const limit = Math.max(marginLeft, bubble.width - marginRight);

        tail.style.left = `${Math.round(clamp(speakerX - left, marginLeft, limit))}px`;
    }

    /** Where the newest line's bottom edge sits. */
    private birthLine(): number {
        return this.viewportHeight ? this.viewportHeight * VIEW_BOTTOM_FRACTION : VIEW_BOTTOM_DEFAULT;
    }

    private get overlap(): number {
        return OVERLAP_VERTICAL * this.fontScale;
    }

    /*
     * Drops every line straight into its slot. The glide exists for the scroll tick, where
     * the whole column moves by one amount and stays in step. A stack change is different:
     * it moves each line by a different amount, so gliding it draws a burst piled in one
     * slot for 150ms — and clamping that per frame just fights the easing and jitters.
     */
    private settle(): void {
        for (const bubble of this.bubbles) bubble.y = bubble.targetY;
    }

    private restack(): void {
        let ceiling = this.birthLine();

        for (let index = this.bubbles.length - 1; index >= 0; index--) {
            const bubble = this.bubbles[index];

            // a line never comes back down, so removing the line under it does not drag
            // the column back into view. Rounded: a fractional slot rounds to a different
            // pixel than its neighbour partway through a glide, and the column ripples
            // instead of travelling as one.
            bubble.targetY = Math.round(Math.min(bubble.targetY, ceiling - bubble.height));
            ceiling = bubble.targetY + this.overlap;
        }
    }

    private scrollUp(): void {
        for (const bubble of this.bubbles) bubble.targetY -= MOVE_UP_PIXELS;
    }

    private recycle(ids: readonly number[]): void {
        for (const id of ids) this.remove(id);

        this.onRecycle(ids);
    }

    private stopScrollWhenEmpty(): void {
        if (this.bubbles.length || this.scroll === undefined) return;

        this.timers.clearInterval(this.scroll);

        this.scroll = undefined;
        this.lastFrameAt = 0;
    }
}
