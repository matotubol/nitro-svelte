import { describe, expect, it } from 'vitest';
import { RoomObjectMenuPosition } from '../roomObjectMenuPosition';

const object = { x: 400, y: 400, top: 300, height: 100 };
const menu = { width: 150, height: 80 };
const viewport = { width: 800, height: 600 };

describe('room object menu placement', () => {
    it('uses the source tall-object inset to sit close to the head', () => {
        expect(new RoomObjectMenuPosition().place(object, menu, viewport, 0)).toEqual({
            x: 325,
            y: 245,
            pointer: 75,
            direction: 'down',
        });
    });
    it('does not inset the attachment for short objects', () => {
        expect(
            new RoomObjectMenuPosition().place(
                { ...object, top: 360, height: 40 },
                menu,
                viewport,
                0,
            ).y,
        ).toBe(280);
    });
    it('ignores small animation jitter without delaying camera or walking translation', () => {
        const position = new RoomObjectMenuPosition();
        const start = position.place(object, menu, viewport, 0);
        const jitter = position.place(
            { ...object, top: 302, height: 98 },
            menu,
            viewport,
            16,
        );
        expect(jitter).toEqual(start);
        const moved = position.place(
            { ...object, x: 430, y: 420, top: 322, height: 98 },
            menu,
            viewport,
            32,
        );
        expect(moved.x - start.x).toBe(30);
        expect(moved.y - start.y).toBe(20);
    });
    it('filters pose changes at the same rate at 30, 60 and 120 fps', () => {
        const sample = (fps: number) => {
            const position = new RoomObjectMenuPosition();
            position.place(object, menu, viewport, 0);
            let result;
            for (let frame = 1; frame <= fps; frame++) {
                result = position.place(
                    { ...object, top: 250, height: 150 },
                    menu,
                    viewport,
                    (frame * 1000) / fps,
                );
            }
            return result;
        };
        expect(sample(30)).toEqual(sample(60));
        expect(sample(60)).toEqual(sample(120));
    });
    it('falls below an object near the upper edge when the menu fits', () => {
        const point = new RoomObjectMenuPosition().place(
            { ...object, y: 130, top: 30 },
            menu,
            viewport,
            0,
        );
        expect(point.y).toBe(138);
        expect(point.direction).toBe('up');
    });
    it('clamps to the viewport when neither side fits and moves the pointer at edges', () => {
        const position = new RoomObjectMenuPosition();
        expect(position.place({ ...object, x: 0 }, menu, viewport, 0).pointer).toBe(13);
        const right = position.place({ ...object, x: 800 }, menu, viewport, 16);
        expect(right.x).toBe(650);
        expect(right.pointer).toBe(137);
        expect(position.place(object, { ...menu, height: 700 }, viewport, 32).y).toBe(
            0,
        );
    });
    it('freezes the object anchor during hover and grows a submenu upward by its height change', () => {
        const position = new RoomObjectMenuPosition();
        const start = position.place(object, menu, viewport, 0);
        const moved = { ...object, x: 500, y: 450, top: 350 };
        expect(position.place(moved, menu, viewport, 16, true)).toEqual(start);
        const expanded = position.place(
            moved,
            { ...menu, height: 230 },
            viewport,
            32,
            true,
        );
        expect(expanded.x).toBe(start.x);
        expect(expanded.y).toBe(start.y - 150);
        expect(position.place(moved, menu, viewport, 48, true)).toEqual(start);
        expect(position.place(moved, menu, viewport, 64).x).toBe(425);
    });
    it('reclamps after viewport resizing while hovered', () => {
        const position = new RoomObjectMenuPosition();
        position.place(object, menu, viewport, 0);
        const resized = position.place(
            object,
            menu,
            { width: 300, height: 200 },
            16,
            true,
        );
        expect(resized.x).toBe(150);
        expect(resized.y).toBe(120);
    });
    it('forgets filtering and hover anchor on target or room reset', () => {
        const position = new RoomObjectMenuPosition();
        position.place(object, menu, viewport, 0);
        position.reset();
        expect(
            position.place(
                { ...object, top: 200, height: 200 },
                menu,
                viewport,
                16,
                true,
            ).y,
        ).toBe(145);
    });
});
