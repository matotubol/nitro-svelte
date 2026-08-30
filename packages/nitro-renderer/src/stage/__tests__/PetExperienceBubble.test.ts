import type { Texture } from 'pixi.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExperienceData } from '../../room/object/visualization/pet/ExperienceData';

// The invariant under test: one Text rasterize + GPU submit per pet-XP event.
// renderBubble is re-requested every visible frame; before the latch, every call
// paid a full Text rasterize and texture write for an unchanged amount.

const utilsMocks = vi.hoisted(() => ({
    generateTexture: vi.fn(),
    writeToTexture: vi.fn(),
    destroyTexture: vi.fn(),
}));

vi.mock('../../utils', () => ({ TextureUtils: utilsMocks }));

vi.mock('pixi.js', () => {
    class Container {
        public children: unknown[] = [];

        public addChild(...items: unknown[]): void {
            this.children.push(...items);
        }

        public removeChild(item: unknown): void {
            this.children = this.children.filter(child => child !== item);
        }

        public destroy(): void {}
    }

    class Sprite {
        public width = 24;

        constructor(public texture: unknown) {}

        public destroy(): void {}
    }

    class Text {
        public anchor = { x: 0 };
        public x = 0;
        public y = 0;

        constructor(public options: unknown) {}
    }

    return { Container, Sprite, Text };
});

const makeBubbleTexture = (): Texture => ({ fake: true }) as unknown as Texture;

describe('ExperienceData bubble render latch', () => {
    beforeEach(() => {
        utilsMocks.generateTexture.mockReset();
        utilsMocks.writeToTexture.mockReset();
        utilsMocks.destroyTexture.mockReset();
        utilsMocks.generateTexture.mockImplementation(makeBubbleTexture);
    });

    it('rasterizes once per amount and serves the cached texture afterwards', () => {
        const data = new ExperienceData({} as unknown as Texture);
        const first = data.renderBubble(5);

        expect(first).toBeDefined();
        expect(utilsMocks.generateTexture).toHaveBeenCalledTimes(1);
        expect(data.amount).toBe(5);

        // the caller re-requests every visible frame; same amount must not re-render
        for (let i = 0; i < 5; i++) expect(data.renderBubble(5)).toBe(first);

        expect(utilsMocks.generateTexture).toHaveBeenCalledTimes(1);
        expect(utilsMocks.writeToTexture).not.toHaveBeenCalled();
    });

    it('re-renders into the existing texture when the amount changes', () => {
        const data = new ExperienceData({} as unknown as Texture);
        const first = data.renderBubble(5);
        const second = data.renderBubble(7);

        expect(second).toBe(first);
        expect(data.amount).toBe(7);
        expect(utilsMocks.generateTexture).toHaveBeenCalledTimes(1);
        expect(utilsMocks.writeToTexture).toHaveBeenCalledTimes(1);

        data.renderBubble(7);

        expect(utilsMocks.writeToTexture).toHaveBeenCalledTimes(1);
    });

    it('dispose destroys the owned texture and renderBubble goes inert', () => {
        const data = new ExperienceData({} as unknown as Texture);
        const texture = data.renderBubble(5);

        data.dispose();

        expect(utilsMocks.destroyTexture).toHaveBeenCalledWith(texture);
        expect(data.renderBubble(9)).toBeUndefined();
        expect(utilsMocks.generateTexture).toHaveBeenCalledTimes(1);
    });
});
