import { describe, expect, it } from 'vitest';
import { arrangeToolbar, chatDock } from '../toolbarLayout';
import { friendControls } from '../toolbarLayout.generated';

const options = {
    builder: true,
    stories: false,
    games: false,
    wired: false,
    camera: false,
};

it('preserves each friend action hit area and the top-left bitmap pivot', () => {
    for (const [control, x] of [
        [friendControls.btn_chat, 0],
        [friendControls.btn_visit, 29],
        [friendControls.button_profile, 58],
    ] as const) {
        expect(control).toMatchObject({ x, y: 0, width: 25, height: 25, tooltip: '' });
        expect(control.layers).toMatchObject([
            { x: 0, y: 0, width: 30, height: 30, bitmapX: 0, bitmapY: 0 },
        ]);
    }
});

describe('bottom_bar_left', () => {
    it('packs only the regions tagged for the current desktop', () => {
        const hotel = arrangeToolbar('VISIBLE_HOTEL', false, options);
        expect(hotel.slots.filter(s => s.shown).map(s => [s.icon.id, s.x])).toEqual([
            ['HOME', 19],
            ['NAVIGATOR', 72],
            ['CATALOGUE', 125],
            ['BUILDER', 178],
            ['MEMENU', 231],
        ]);
        expect(hotel.dividerX).toBe(284);
        expect(hotel.windowWidth).toBe(520);
        const room = arrangeToolbar('VISIBLE_ROOM', false, options);
        expect(room.slots.filter(s => s.shown).map(s => s.icon.id)).toEqual([
            'RECEPTION',
            'NAVIGATOR',
            'PROGRESSION',
            'CATALOGUE',
            'BUILDER',
            'INVENTORY',
            'MEMENU',
        ]);
        expect(room.chatClearance).toBe(room.dividerX);
    });

    it('keeps collapsed tags distinct from expanded hotel and room tags', () => {
        const compact = arrangeToolbar('VISIBLE_HOTEL', true, options);
        expect(compact.slots.filter(s => s.shown).map(s => [s.icon.id, s.x])).toEqual([
            ['CATALOGUE', 19],
            ['BUILDER', 72],
            ['INVENTORY', 125],
            ['MEMENU', 178],
        ]);
        expect(compact.chatClearance).toBe(185);
        expect(compact.windowWidth).toBe(430);
    });

    it('checks optional icons against both the desktop and their runtime gates', () => {
        const enabled = {
            builder: false,
            stories: true,
            games: true,
            wired: true,
            camera: true,
        };
        const visible = (mode: 'VISIBLE_ROOM' | 'VISIBLE_NOOB' | 'VISIBLE_HOTEL') =>
            arrangeToolbar(mode, false, enabled)
                .slots.filter(s => s.shown)
                .map(s => s.icon.id);
        expect(visible('VISIBLE_HOTEL')).toEqual([
            'HOME',
            'NAVIGATOR',
            'GAMES',
            'STORIES',
            'CATALOGUE',
            'MEMENU',
        ]);
        expect(visible('VISIBLE_NOOB')).toEqual([
            'HOME',
            'NAVIGATOR',
            'CATALOGUE',
            'INVENTORY',
            'MEMENU',
            'WIRED_MENU',
            'CAMERA',
        ]);
        expect(visible('VISIBLE_ROOM').slice(-2)).toEqual(['WIRED_MENU', 'CAMERA']);
    });
});

describe('chat docking', () => {
    it('overlaps the toolbar when the centered input clears both icon groups', () => {
        expect(chatDock(1600, 430, 130)).toEqual({
            width: 471,
            left: 564.5,
            bottom: 6,
        });
    });
    it('moves above the toolbar when the left or right icons would overlap', () => {
        expect(chatDock(900, 430, 130).bottom).toBe(62);
        expect(chatDock(1600, 430, 650).bottom).toBe(62);
    });
    it('redocks after icons collapse without a viewport resize', () => {
        expect(chatDock(1400, 430, 130).bottom).toBe(62);
        expect(chatDock(1400, 300, 130).bottom).toBe(6);
    });
    it('keeps the input inside a narrow viewport', () => {
        const dock = chatDock(320, 430, 130);
        expect(dock.left).toBe(12);
        expect(dock.left + dock.width).toBe(308);
        expect(dock.bottom).toBe(62);
    });
});
