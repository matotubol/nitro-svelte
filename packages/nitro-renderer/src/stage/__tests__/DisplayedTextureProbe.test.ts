import { Texture, TextureSource } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { FrameDriver } from '../frame/FrameDriver';
import type { AtlasPageFactory } from '../gpu/AtlasArena';
import { AtlasArena } from '../gpu/AtlasArena';
import { GpuService } from '../gpu/GpuService';
import { ReclaimQueue } from '../gpu/ReclaimQueue';
import type { RoomObjectEntry } from '../room/RoomObjectRegistry';
import { RoomStage } from '../room/RoomStage';
import type { PlaneNode } from '../scene/PlaneNode';

// GetConfigValue reads window.NitroParsedConfig; node tests stub it empty
(
    globalThis as unknown as { window: { NitroParsedConfig: Record<string, unknown> } }
).window ??= { NitroParsedConfig: {} };

const MODEL = ['xxxx', 'x000', 'x000', 'xxxx'].join('\r');

const makeStage = () => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => undefined, 32);
    const stage = new RoomStage(1, { gpu, driver, unregister: () => undefined });

    stage.parseFloorPlan(MODEL, -1);

    return { stage, driver };
};

const planesOf = (stage: RoomStage): PlaneNode[] =>
    (stage as unknown as { _planes: PlaneNode[] })._planes;

const registryOf = (stage: RoomStage) =>
    (
        stage as unknown as {
            _registry: { all: () => IterableIterator<RoomObjectEntry> };
        }
    )._registry;

// one page, two slots on it — the shape the probe has to tell apart
const makePage = () => {
    const pages: Texture[] = [];
    const createPage: AtlasPageFactory = size => {
        const page = new Texture({
            source: new TextureSource({ width: size, height: size }),
        });

        pages.push(page);

        return page;
    };
    const arena = new AtlasArena(new ReclaimQueue(), { createPage });
    const slots = [arena.lease(90, 130)!.texture, arena.lease(90, 130)!.texture];

    return { page: pages[0], slots };
};

// A registry entry is a bag of five fields; the probe reads three of them, so the rest
// are never touched and a literal is the honest fake here.
const spriteRecordEntry = (texture: Texture): RoomObjectEntry =>
    ({
        object: {
            type: 'mannequin',
            id: 7,
            visualization: { sprites: [{ name: 'avatar', texture }] },
        },
    }) as unknown as RoomObjectEntry;

// The dev displayed-probe (TextureDeathAudit -> NitroStage -> RoomStage) exists to name
// the ONE owner of a texture that is dying while still on screen. Under AtlasArena its
// source-identity match becomes a liability in one direction and load-bearing in the
// other: ~315 unrelated avatar frames share a page source, so matching a dying SLOT by
// source would confidently name the wrong avatar — but a dying PAGE really does take
// every slot on it, so there the source match is the only thing that can find an owner.
describe('RoomStage.findDisplayedTexture with atlas slots', () => {
    it('matches a displayed slot by Texture identity and never by its shared page', () => {
        const { stage, driver } = makeStage();
        const { slots } = makePage();
        const [displayed, elsewhere] = slots;
        const plane = planesOf(stage)[0];

        expect(displayed.source).toBe(elsewhere.source);

        plane.sprite.texture = displayed;

        expect(stage.findDisplayedTexture(displayed)).toBe('plane#0');
        // the other slot is a different avatar's frame on the same page: not displayed
        // here, and the probe must not claim it is
        expect(stage.findDisplayedTexture(elsewhere)).toBeUndefined();

        stage.dispose();
        driver.stop();
    });

    it('names the slot owners of a dying PAGE — the one path that reaches this', () => {
        const { stage, driver } = makeStage();
        const { page, slots } = makePage();
        const plane = planesOf(stage)[0];

        plane.sprite.texture = slots[0];

        // AtlasArena's failed-clear path destroys the page itself, and every frame on it
        // dies with it. The page is unbranded, so it reaches destroyTexture and its
        // probe; suppressing the source match on the HELD side (which is what testing
        // both sides did) answered "nobody is displaying this page" while an avatar was.
        expect(stage.findDisplayedTexture(page)).toBe('plane#0');

        stage.dispose();
        driver.stop();
    });

    it('does not name a displayed PAGE as the owner of a dying slot', () => {
        const { stage, driver } = makeStage();
        const { page, slots } = makePage();
        const plane = planesOf(stage)[0];

        plane.sprite.texture = page;

        // the asymmetric half: a slot's death is its own cell's, so a whole-page holder
        // is not its owner even though the two share a source
        expect(stage.findDisplayedTexture(slots[0])).toBeUndefined();

        stage.dispose();
        driver.stop();
    });

    it('walks sprite records too, not only plane sprites', () => {
        const { stage, driver } = makeStage();
        const { slots } = makePage();
        const registry = registryOf(stage);
        const all = vi
            .spyOn(registry, 'all')
            .mockReturnValue(
                [spriteRecordEntry(slots[0])][Symbol.iterator]() as IterableIterator<
                    ReturnType<typeof spriteRecordEntry>
                >,
            );

        // the real production holder of a composed frame in a FURNITURE sprite record is
        // FurnitureMannequinVisualization.getTexture
        expect(stage.findDisplayedTexture(slots[0])).toBe(
            "mannequin#7 sprite 'avatar'",
        );

        all.mockRestore();
        stage.dispose();
        driver.stop();
    });

    it('names a sprite-record holder by SOURCE when the dying texture is its page', () => {
        const { stage, driver } = makeStage();
        const { page, slots } = makePage();
        const registry = registryOf(stage);
        const all = vi
            .spyOn(registry, 'all')
            .mockReturnValue(
                [spriteRecordEntry(slots[0])][Symbol.iterator]() as IterableIterator<
                    ReturnType<typeof spriteRecordEntry>
                >,
            );

        // The direction the suite never ran: `held === texture` is FALSE here (a slot is
        // not its page), so the source arm is the only thing that can answer. Page
        // reclaim is a routine production path (idle eviction, and reclaim at the cap),
        // and a mannequin sprite record is a shipped holder of a composed frame — drop
        // the source arm and the probe answers 'nobody is displaying this page' at the
        // one moment it is read, while an avatar frame on that page is on screen.
        expect(stage.findDisplayedTexture(page)).toBe("mannequin#7 sprite 'avatar'");

        all.mockRestore();
        stage.dispose();
        driver.stop();
    });
    it('keeps the source match for ordinary textures (a wrapper over a dying source)', () => {
        const { stage, driver } = makeStage();
        const source = new TextureSource({ width: 8, height: 8 });
        const held = new Texture({ source });
        const wrapper = new Texture({ source });
        const plane = planesOf(stage)[0];

        plane.sprite.texture = held;

        expect(wrapper).not.toBe(held);
        // unchanged behaviour off the atlas: a different Texture over the dying source
        // still names the owner, which is the whole reason the source match exists
        expect(stage.findDisplayedTexture(wrapper)).toBe('plane#0');

        stage.dispose();
        driver.stop();
    });
});
