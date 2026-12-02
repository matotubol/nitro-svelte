import { describe, expect, it } from 'vitest';
import {
    FriendRequestPosition,
    RoomObjectMenuPosition,
} from '../roomObjectMenuPosition';

it('centres a request on the sprite, interpolates movement, and holds a pressed bubble', () => {
    const placement = new FriendRequestPosition(),
        size = { width: 197, height: 83 };
    const bounds = { x: 100, y: 200, width: 60 };
    expect(placement.place(bounds, size, false)).toMatchObject({
        x: 31,
        y: 127,
        direction: 'down',
    });
    expect(placement.place({ ...bounds, x: 120 }, size, false).x).toBe(41);
    expect(placement.place({ ...bounds, x: 200 }, size, true).x).toBe(41);
    placement.reset();
    expect(placement.place({ ...bounds, x: 200 }, size, false).x).toBe(131);
});

const object = { x: 400, y: 400, top: 300, height: 100 };
const menu = { width: 150, height: 80 };
const viewport = { width: 800, height: 600 };

describe('room object menu placement', () => {
    it('places the menu ten pixels above the avatar and follows camera translation', () => {
        const position = new RoomObjectMenuPosition();
        const initial = position.place(object, menu, viewport);
        expect(initial).toEqual({ x: 325, y: 210, pointer: 75, direction: 'down' });
        const moved = position.place(
            { ...object, x: 430, y: 420, top: 320 },
            menu,
            viewport,
        );
        expect(moved.x - initial.x).toBe(30);
        expect(moved.y - initial.y).toBe(20);
    });
    it('keeps the tallest sample for 25 frames then releases three pixels per frame', () => {
        const position = new RoomObjectMenuPosition();
        position.place(object, menu, viewport);
        const short = { ...object, top: 305, height: 95 };
        for (let i = 0; i < 24; i++) position.place(short, menu, viewport);
        expect(position.place(short, menu, viewport).y).toBe(213);
        expect(position.place(short, menu, viewport).y).toBe(215);
    });
    it('falls below an object near the upper edge when the menu fits', () => {
        const point = new RoomObjectMenuPosition().place(
            { ...object, y: 130, top: 30 },
            menu,
            viewport,
        );
        expect(point.y).toBe(138);
        expect(point.direction).toBe('up');
    });
    it('clamps to the viewport when neither side fits and moves the pointer at edges', () => {
        const position = new RoomObjectMenuPosition();
        expect(position.place({ ...object, x: 0 }, menu, viewport).pointer).toBe(13);
        const right = position.place({ ...object, x: 800 }, menu, viewport);
        expect(right.x).toBe(650);
        expect(right.pointer).toBe(137);
        expect(position.place(object, { ...menu, height: 700 }, viewport).y).toBe(0);
    });
    it('freezes the object anchor during hover and grows a submenu upward by its height change', () => {
        const position = new RoomObjectMenuPosition();
        const start = position.place(object, menu, viewport);
        const moved = { ...object, x: 500, y: 450, top: 350 };
        expect(position.place(moved, menu, viewport, true)).toEqual(start);
        const expanded = position.place(
            moved,
            { ...menu, height: 230 },
            viewport,
            true,
        );
        expect(expanded.x).toBe(start.x);
        expect(expanded.y).toBe(start.y - 150);
        expect(position.place(moved, menu, viewport, true)).toEqual(start);
        expect(position.place(moved, menu, viewport).x).toBe(425);
    });
    it('reclamps after viewport resizing while hovered', () => {
        const position = new RoomObjectMenuPosition();
        position.place(object, menu, viewport);
        const resized = position.place(object, menu, { width: 300, height: 200 }, true);
        expect(resized.x).toBe(150);
        expect(resized.y).toBe(120);
    });
    it('forgets filtering and hover anchor on target or room reset', () => {
        const position = new RoomObjectMenuPosition();
        position.place(object, menu, viewport);
        position.reset();
        expect(
            position.place({ ...object, top: 200, height: 200 }, menu, viewport, true)
                .y,
        ).toBe(110);
    });
});
