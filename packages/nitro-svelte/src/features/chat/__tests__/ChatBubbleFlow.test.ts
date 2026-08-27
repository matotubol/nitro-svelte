import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BubbleElements, ChatAnchors } from '../ChatBubbleFlow';
import { ChatBubbleFlow } from '../ChatBubbleFlow';

const POINTER_MARGINS = [28, 15] as const;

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

        expect(positionOf(newer).y).toBe(120);
        // 10px of deliberate overlap: the older line clears the newer one by height - 10
        expect(positionOf(older).y).toBe(100);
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
