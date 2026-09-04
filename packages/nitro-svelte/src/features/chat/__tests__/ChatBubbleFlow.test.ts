import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BubbleElements, ChatAnchors } from '../ChatBubbleFlow';
import { ChatBubbleFlow, OVERLAP_VERTICAL } from '../ChatBubbleFlow';

const POINTER_MARGINS = [28, 15] as const;
/** `SCROLL_INTERVAL_MS` — module-private, so the suite names it once here. */
const SCROLL_INTERVAL_MS = 6000;

/** The slot tops for `count` equal boxes, oldest first — derived rather than hard-coded,
 *  so tuning the overlap (a visual knob) never turns the suite red. */
const topsFor = (count: number, height = 30, birthLine = 150): number[] => {
    const tops: number[] = [];
    let ceiling = birthLine;

    for (let index = 0; index < count; index++) {
        const top = Math.round(ceiling - height);

        tops.unshift(top);
        ceiling = top + OVERLAP_VERTICAL;
    }

    return tops;
};

type FakeBubble = BubbleElements & {
    root: { offsetWidth: number; offsetHeight: number; style: { transform: string; visibility: string } };
    tail: { style: { left: string } };
};

const fakeBubble = (width: number, height: number): FakeBubble => ({
    root: { offsetWidth: width, offsetHeight: height, style: { transform: '', visibility: 'hidden' } },
    tail: { style: { left: '' } },
});

/** `translate3d(120px, 90px, 0)` -> { x: 120, y: 90 } */
const positionOf = (bubble: FakeBubble): { x: number; y: number } => {
    const match = /translate3d\((-?\d+)px, (-?\d+)px/.exec(bubble.root.style.transform);

    if (!match) throw new Error(`no transform written: "${bubble.root.style.transform}"`);

    return { x: Number(match[1]), y: Number(match[2]) };
};

const makeFlow = () => {
    const recycled: number[] = [];
    /** one entry per speaker query — a retained handle would leave this flat */
    const speakerLookups: number[] = [];

    let tileX = 400;
    let speakerX: number | undefined = 400;

    const anchors: ChatAnchors = {
        tileScreenX: () => tileX,
        speakerScreenX: objectId => {
            speakerLookups.push(objectId);

            return speakerX;
        },
    };

    const flow = new ChatBubbleFlow(anchors, ids => recycled.push(...ids));

    flow.resize(800, 600);

    return {
        flow,
        recycled,
        speakerLookups,
        setTileX: (value: number) => (tileX = value),
        setSpeakerX: (value: number | undefined) => (speakerX = value),
    };
};

beforeEach(() => vi.useFakeTimers());

afterEach(() => vi.useRealTimers());

describe('ChatBubbleFlow', () => {
    it('places a new line at the birth quarter, centred on its speaker', () => {
        const { flow } = makeFlow();
        const bubble = fakeBubble(100, 30);

        flow.add({ id: 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements: bubble });
        flow.update(0);

        // 600 * 0.25 = 150 is the bottom edge; 400 is the tile, so 350 is the left edge
        expect(positionOf(bubble)).toEqual({ x: 350, y: 120 });
        expect(bubble.root.style.visibility).toBe('visible');
    });

    it('pushes older lines up when a new one arrives', () => {
        const { flow } = makeFlow();
        const older = fakeBubble(100, 30);
        const newer = fakeBubble(100, 30);

        flow.add({ id: 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements: older });
        flow.update(0);
        flow.add({ id: 2, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements: newer });
        flow.update(1000);

        // the older line clears the newer one by its height, less the deliberate overlap
        expect([positionOf(older).y, positionOf(newer).y]).toEqual(topsFor(2));
    });

    it('stacks a burst without drawing one line over another', () => {
        const { flow } = makeFlow();
        const bubbles = [fakeBubble(100, 30), fakeBubble(100, 30), fakeBubble(100, 30)];

        // three lines inside one 150ms glide — a fast typist, or three people at once
        bubbles.forEach((elements, index) => {
            flow.add({ id: index + 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements });
            flow.update(index * 16);
        });

        // evenly stacked, newest at the birth line — not three lines piled in one slot
        expect(bubbles.map(bubble => positionOf(bubble).y)).toEqual(topsFor(3));
    });

    it('travels as one column, holding its spacing through every frame of a scroll', () => {
        const { flow } = makeFlow();
        const bubbles = [fakeBubble(100, 30), fakeBubble(100, 30), fakeBubble(100, 30)];

        bubbles.forEach((elements, index) =>
            flow.add({ id: index + 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements }));

        const spacing = (): number[] => {
            const tops = bubbles.map(bubble => positionOf(bubble).y);

            return [tops[1] - tops[0], tops[2] - tops[1]];
        };

        flow.update(0);

        const settled = spacing();

        vi.advanceTimersByTime(SCROLL_INTERVAL_MS);

        // mid-glide: the gaps must not breathe while the column is travelling, or the
        // lines ripple against each other instead of moving together
        for (const at of [16, 32, 48, 64, 96, 500]) {
            flow.update(at);

            expect(spacing()).toEqual(settled);
        }
    });

    it('keeps the overlap proportional across text sizes', () => {
        // XXL: the boxes grow with the text, and the overlap has to grow with them or the
        // stack reads tighter at S than it does at XXL
        const scale = 1.75;
        const height = Math.round(30 * scale);
        const { flow } = makeFlow();
        const bubbles = [fakeBubble(100, height), fakeBubble(100, height)];

        flow.remeasure(scale);

        bubbles.forEach((elements, index) => {
            flow.add({ id: index + 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements });
            flow.update(index * 16);
        });

        const [older, newer] = bubbles.map(bubble => positionOf(bubble).y);
        const gap = newer - older;

        // the same fraction of a box as at size S, not the same pixel count
        expect(gap).toBe(Math.round(height - (OVERLAP_VERTICAL * scale)));
        expect(gap / height).toBeCloseTo((30 - OVERLAP_VERTICAL) / 30, 2);
    });

    it('re-projects the body from its tile and re-aims the tail from a fresh lookup', () => {
        const { flow, speakerLookups, setTileX, setSpeakerX } = makeFlow();
        const bubble = fakeBubble(100, 30);

        flow.add({ id: 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements: bubble });
        flow.update(0);

        expect(bubble.tail.style.left).toBe('50px');

        // the camera pans right and the speaker walks further right still
        setTileX(500);
        setSpeakerX(700);
        flow.update(16);

        expect(positionOf(bubble).x).toBe(450);
        // clamped to the style's right pointer margin rather than detaching
        expect(bubble.tail.style.left).toBe('85px');
        // one lookup per frame, never a handle held between them
        expect(speakerLookups).toEqual([42, 42]);
    });

    it('freezes the tail where it was once the speaker leaves', () => {
        const { flow, setSpeakerX } = makeFlow();
        const bubble = fakeBubble(100, 30);

        flow.add({ id: 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements: bubble });
        flow.update(0);

        setSpeakerX(undefined);
        flow.update(16);

        expect(bubble.tail.style.left).toBe('50px');
    });

    it('scrolls a line out of the top and recycles it', () => {
        const { flow, recycled } = makeFlow();
        const bubble = fakeBubble(100, 30);

        // a short view puts the birth line close to the top, so the scroll tick reaches
        // it well inside the lifetime backstop
        flow.resize(800, 200);
        flow.add({ id: 1, objectId: 42, location: { x: 3, y: 4, z: 0 }, pointerMargins: POINTER_MARGINS, elements: bubble });
        flow.update(0);

        expect(positionOf(bubble).y).toBe(20);

        // 4 scroll ticks = 76px, past the -10 cleanup line for a 30px box
        vi.advanceTimersByTime(4 * 6000);
        flow.update(1000);

        expect(recycled).toEqual([1]);
        expect(flow.size).toBe(0);
    });

    it('recycles a line the frame loop never got round to', () => {
        const { flow, recycled } = makeFlow();

        flow.add({ id: 1, objectId: 42, location: undefined, pointerMargins: POINTER_MARGINS, elements: fakeBubble(100, 30) });

        vi.advanceTimersByTime(60_000);

        expect(recycled).toEqual([1]);
        expect(flow.size).toBe(0);
    });

    it('leaves no timers behind on dispose', () => {
        const { flow } = makeFlow();

        flow.add({ id: 1, objectId: 42, location: undefined, pointerMargins: POINTER_MARGINS, elements: fakeBubble(100, 30) });
        flow.add({ id: 2, objectId: 43, location: undefined, pointerMargins: POINTER_MARGINS, elements: fakeBubble(100, 30) });

        // two expiry timeouts plus the shared scroll interval
        expect(vi.getTimerCount()).toBe(3);

        flow.dispose();

        expect(vi.getTimerCount()).toBe(0);
        expect(flow.size).toBe(0);
    });

    it('drops every timer when the last line is removed', () => {
        const { flow } = makeFlow();

        flow.add({ id: 1, objectId: 42, location: undefined, pointerMargins: POINTER_MARGINS, elements: fakeBubble(100, 30) });
        flow.clear();

        expect(vi.getTimerCount()).toBe(0);

        flow.dispose();
    });
});
