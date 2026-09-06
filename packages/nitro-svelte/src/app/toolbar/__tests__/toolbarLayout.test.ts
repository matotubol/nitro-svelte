import { describe, expect, it } from 'vitest';
import { chatDock } from '../toolbarLayout';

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
