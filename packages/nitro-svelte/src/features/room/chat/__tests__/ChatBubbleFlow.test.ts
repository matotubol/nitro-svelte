import { describe, expect, it } from 'vitest';
import { ChatBubbleFlow } from '../ChatBubbleFlow';
import { solveCollisions, type ChatCollider } from '../chatCollision';

function setup() {
    let pan = 0;
    let speaker: number | undefined;
    const recycled: number[] = [];
    const flow = new ChatBubbleFlow(
        {
            tileScreenX: location => location.x + pan,
            speakerScreenX: () => speaker,
        },
        ids => recycled.push(...ids),
    );
    flow.resize(1000, 600);
    let id = 0;
    const add = (
        x = 400,
        width = 100,
        height = 30,
        insets: readonly [number, number, number, number] = [0, 0, 0, 0],
    ) => {
        const elements = {
            root: {
                offsetWidth: width,
                offsetHeight: height,
                style: { transform: '', visibility: 'hidden' },
            },
            tail: { offsetTop: height - 1, offsetHeight: 6, style: { left: '' } },
        };
        flow.add({
            id: ++id,
            objectId: id,
            location: { x, y: 0, z: 0 },
            pointerMargins: [28, 15],
            insets,
            elements,
        });
        return elements;
    };
    return {
        flow,
        add,
        recycled,
        pan: (x: number) => {
            pan = x;
        },
        speaker: (x: number | undefined) => {
            speaker = x;
        },
    };
}

function position(bubble: ReturnType<ReturnType<typeof setup>['add']>) {
    const match = /translate3d\((-?\d+)px, (-?\d+)px/.exec(bubble.root.style.transform);
    if (!match) throw new Error('Bubble has no transform');
    return { x: Number(match[1]), y: Number(match[2]) };
}

describe('AS3 chat flow', () => {
    it('subtracts source skin insets when mapping simulation coordinates to the body', () => {
        const { flow, add } = setup();
        const bubble = add(400, 100, 30, [6, 4, 5, 0]);
        flow.update(0);
        expect(position(bubble)).toEqual({ x: 349, y: 146 });
    });

    it('preserves collision displacement during camera pan', () => {
        const { flow, add, pan } = setup();
        const a = add(200);
        const b = add(430);
        flow.update(0);
        for (let time = 16; time <= 320; time += 16) flow.update(time);
        const before = [position(a).x, position(b).x];
        pan(100);
        flow.update(336);
        flow.update(352);
        expect([position(a).x, position(b).x]).toEqual(before.map(x => x + 100));
    });

    it('births at the view quarter and waits 150ms before revealing', () => {
        const { flow, add } = setup();
        const bubble = add();
        flow.update(0);
        expect(position(bubble)).toEqual({ x: 350, y: 150 });
        flow.update(149);
        expect(bubble.root.style.visibility).toBe('hidden');
        flow.update(150);
        expect(bubble.root.style.visibility).toBe('visible');
    });

    it('lets distant speakers share a row', () => {
        const { flow, add } = setup();
        const a = add(200);
        const b = add(800);
        flow.update(0);
        flow.update(150);
        expect(position(a)).toEqual({ x: 150, y: 150 });
        expect(position(b)).toEqual({ x: 750, y: 150 });
    });

    it('resolves a same-speaker burst using body plus pointer minus the source overlap', () => {
        const { flow, add } = setup();
        const bubbles = [add(), add(), add()];
        flow.update(0);
        // Let the bounded solver finish before the visibility delay expires.
        for (let time = 16; time <= 320; time += 16) flow.update(time);
        const ys = bubbles.map(bubble => position(bubble).y);
        expect(ys[2]).toBe(150);
        expect(ys[1]).toBeLessThanOrEqual(125);
        expect(ys[0]).toBeLessThanOrEqual(ys[1] - 25);
        expect(
            bubbles.every(bubble => bubble.root.style.visibility === 'visible'),
        ).toBe(true);
    });

    it('finishes a scroll in 150ms independently of intermediate frame count', () => {
        function run(frames: number[]) {
            const { flow, add } = setup();
            const bubble = add();
            flow.update(0);
            flow.update(6001);
            for (const time of frames) flow.update(time);
            return position(bubble).y;
        }
        expect(run([6076])).toBe(141);
        expect(run([6151])).toBe(131);
        expect(run([6026, 6051, 6076, 6101, 6126, 6151])).toBe(131);
    });

    it.each([
        [0, 3000],
        [1, 6000],
        [2, 12000],
    ])('uses room scroll speed %i', (speed, interval) => {
        const { flow, add } = setup();
        flow.configure({ mode: 0, scrollUpFrequency: speed });
        const bubble = add();
        flow.update(0);
        flow.update(interval);
        expect(position(bubble).y).toBe(150);
        flow.update(interval + 1);
        flow.update(interval + 151);
        expect(position(bubble).y).toBe(131);
    });

    it('moves the body with camera pan and aims the tail at the live speaker or frozen tile', () => {
        const { flow, add, pan, speaker } = setup();
        const bubble = add();
        flow.update(0);
        speaker(700);
        flow.update(150);
        expect(bubble.tail.style.left).toBe('85px');
        pan(100);
        flow.update(166);
        expect(position(bubble).x).toBe(450);
        speaker(undefined);
        flow.update(182);
        expect(position(bubble).x).toBe(450);
        expect(bubble.tail.style.left).toBe('50px');
    });

    it('warps both ways on viewport resize without restarting old motion', () => {
        const { flow, add } = setup();
        const bubble = add();
        flow.update(0);
        flow.resize(1000, 800);
        flow.update(16);
        expect(position(bubble).y).toBe(200);
        flow.update(32);
        expect(position(bubble).y).toBe(200);
        flow.resize(1000, 400);
        flow.update(48);
        expect(position(bubble).y).toBe(100);
    });

    it('separates distant speakers vertically in line-by-line mode', () => {
        const { flow, add } = setup();
        flow.configure({ mode: 1, scrollUpFrequency: 1 });
        const a = add(200);
        const b = add(800);
        flow.update(0);
        flow.update(150);
        expect(position(a).y).toBeLessThan(position(b).y);
        expect(position(b).x).toBe(710);
    });

    it('recycles only after a bubble leaves the flow, and clears without timers', () => {
        const { flow, add, recycled } = setup();
        flow.resize(1000, 40);
        add();
        flow.update(0);
        for (let time = 6001; time <= 24004; time += 6001) flow.update(time);
        expect(recycled).toEqual([1]);
        expect(flow.size).toBe(0);
        add();
        flow.dispose();
        flow.update(30000);
        expect(flow.size).toBe(0);
        expect(recycled).toEqual([1]);
    });
});

describe('collision impulses', () => {
    const collider = (x: number): ChatCollider => ({
        x,
        y: 150,
        width: 100,
        height: 25,
        wideOffset: -70,
        fullHeight: false,
    });
    it('resolves shallow horizontal collisions sideways without raising either bubble', () => {
        const a = collider(100);
        const b = collider(330);
        solveCollisions([a, b], false);
        expect(a.x).toBeLessThan(100);
        expect(b.x).toBeGreaterThan(330);
        expect(b.x - a.x).toBeGreaterThanOrEqual(240);
        expect([a.y, b.y]).toEqual([150, 150]);
    });
    it('does not move an isolated bubble', () => {
        const a = collider(100);
        solveCollisions([a], false);
        expect([a.x, a.y]).toEqual([100, 150]);
    });
});
