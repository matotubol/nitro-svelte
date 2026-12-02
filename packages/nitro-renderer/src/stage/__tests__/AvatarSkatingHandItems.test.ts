import {
    AvatarActionStateType as Action,
    AvatarActionType,
    AvatarBodyPartType as Body,
    AvatarFigurePartType as Part,
    AvatarScaleType,
    AvatarSetType,
    type IEffectMapLibrary,
} from '@nitrodevco/nitro-api';
import { Texture, TextureSource } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GetAssetManager } from '../../assets';
import { GraphicAsset } from '../../assets/GraphicAsset';
import { GraphicAssetCollection } from '../../assets/GraphicAssetCollection';
import { AssetAliasCollection } from '../../avatar/alias/AssetAliasCollection';
import { AvatarAssetDownloadManager } from '../../avatar/AvatarAssetDownloadManager';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { AvatarImage } from '../../avatar/AvatarImage';
import { EffectAssetDownloadManager } from '../../avatar/EffectAssetDownloadManager';
import { buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarRasterHost } from './FakeAvatarRasterHost';

afterEach(() => vi.restoreAllMocks());

describe('carried items and skating artwork', () => {
    it('uses the carrying and drinking artwork authored for each wire ID', () => {
        const structure = buildStructure();
        const carry = structure.getActionDefinition(AvatarActionType.CarryItem);
        const use = structure.getActionDefinition(AvatarActionType.UseItem);
        expect(carry?.getParameterValue('4')).toBe('3');
        expect(use?.getParameterValue('4')).toBe('3');
        expect(carry?.getParameterValue('1000')).toBe('76');
        // The drink has different resting and sipping artwork.
        expect(carry?.getParameterValue('2')).toBe('1');
        expect(use?.getParameterValue('2')).toBe('6');
    });

    it('waits for the hand atlas even when the worn figure needs no hand-item library', async () => {
        const assets = GetAssetManager();
        const atlas = new GraphicAssetCollection(
            { type: 'figure' },
            undefined,
            undefined,
            'figures/hh_human_item',
        );
        let available = false;
        vi.spyOn(assets, 'getCollection').mockImplementation(name =>
            name === atlas.name && available ? atlas : undefined,
        );
        const waiting = Promise.withResolvers<boolean>();
        vi.spyOn(assets, 'downloadAsset').mockImplementation(async () => {
            available = await waiting.promise;
            return available;
        });
        const manager = new AvatarAssetDownloadManager(buildStructure());
        manager.processFigureMap(
            [{ id: 'hh_human_item', revision: 1, parts: [] }],
            '/%libname%',
        );
        manager.processMissingLibraries();
        manager.setReady();
        const figure = new AvatarFigureContainer('hd-180-1');
        const ready = manager.downloadAvatarFigureAsync(figure);
        expect(manager.isAvatarFigureContainerReady(figure)).toBe(false);
        waiting.resolve(true);
        await ready;
        expect(manager.isAvatarFigureContainerReady(figure)).toBe(true);
    });

    it.each([
        [45, 'TaggedIceSkatingboys', 'IceSkatingboys'],
        [46, 'TaggedIceSkatinggirls', 'IceSkatinggirls'],
        [57, 'TaggedRollerSkatingboys', 'RollerSkatingboys'],
        [58, 'TaggedRollerSkatinggirls', 'RollerSkatinggirls'],
    ] as const)(
        'loads the shoes and shared glow for a first observation of effect %i',
        async (id, tag, shoes) => {
            const assets = GetAssetManager();
            const loaded = new Map<string, GraphicAssetCollection>();
            vi.spyOn(assets, 'getCollection').mockImplementation(name =>
                loaded.get(name),
            );
            const waiting = Promise.withResolvers<void>();
            const fetch = vi
                .spyOn(assets, 'downloadAsset')
                .mockImplementation(async name => {
                    if (name === shoes) await waiting.promise;
                    const key = 'effects/' + name;
                    loaded.set(
                        key,
                        new GraphicAssetCollection(
                            { type: 'fx' },
                            undefined,
                            undefined,
                            key,
                        ),
                    );
                    return true;
                });
            const manager = new EffectAssetDownloadManager(buildStructure());
            const entries: IEffectMapLibrary[] = [
                [45, 'TaggedIceSkatingboys'],
                [46, 'TaggedIceSkatinggirls'],
                [57, 'TaggedRollerSkatingboys'],
                [58, 'TaggedRollerSkatinggirls'],
                [38, 'IceSkatingboys'],
                [39, 'IceSkatinggirls'],
                [55, 'RollerSkatingboys'],
                [56, 'RollerSkatinggirls'],
            ].map(([effect, lib]) => ({
                id: String(effect),
                lib: String(lib),
                revision: 1,
                type: 'fx',
            }));
            manager.processEffectMap(entries, '%libname%');
            manager.setReady();
            const listener = { resetEffect: vi.fn() };
            manager.downloadAvatarEffect(id, listener);
            const ready = manager.downloadAvatarEffectAsync(id);
            await Promise.resolve();
            expect(manager.isAvatarEffectReady(id)).toBe(false);
            expect(listener.resetEffect).not.toHaveBeenCalled();
            waiting.resolve();
            await ready;
            const expected = [...new Set([tag, shoes, 'TaggedIceSkatingboys'])].sort();
            expect(fetch.mock.calls.map(([name]) => name).sort()).toEqual(expected);
            expect(listener.resetEffect).toHaveBeenCalledExactlyOnceWith(id);
            expect(manager.isAvatarEffectReady(id)).toBe(true);
        },
    );

    it('repaints a warm standing frame at its original angle when the skate artwork arrives', () => {
        const structure = buildStructure();
        const assets = new AssetAliasCollection();
        const texture = new Texture({
            source: new TextureSource({ width: 8, height: 16 }),
        });
        const art = GraphicAsset.createAsset('test', '', texture, -10, -20);
        const lookup = vi.spyOn(assets, 'getAsset').mockReturnValue(art);
        const host = new FakeAvatarRasterHost();
        const image = new AvatarImage(
            structure,
            assets,
            new AvatarFigureContainer('hd-180-1.sh-300-61'),
            AvatarScaleType.Large,
            undefined,
            undefined,
            host,
        );
        try {
            image.setDirection(AvatarSetType.Full, 3);
            image.initActionAppends();
            image.appendAction(Action.Posture, Action.Stand);
            image.appendAction(Action.Effect, 38);
            image.endActionAppends();
            image.getImage(AvatarSetType.Full, false);
            lookup.mockClear();
            structure.registerAnimations([
                {
                    name: 'fx.38',
                    overrides: [
                        {
                            name: 'iceskatestand',
                            override: Action.Stand,
                            frames: [
                                {
                                    bodyparts: [
                                        {
                                            id: Body.Torso,
                                            action: AvatarActionType.Default,
                                            items: [{ id: Part.Shoes, base: 'fx38_1' }],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ]);
            image.resetEffect(38);
            image.getImage(AvatarSetType.Full, false);
            expect(lookup).toHaveBeenCalledWith('h_std_sh_fx38_1_3_0');
        } finally {
            image.dispose();
            host.flushReclaim();
            texture.destroy(true);
        }
        expect(host.leasesLive).toBe(0);
    });

    it.each([Action.Stand, Action.Walk])(
        'draws the hand, skates and tag glow together during %s',
        posture => {
            const structure = buildStructure();
            structure.registerAnimations([
                {
                    name: 'fx.45',
                    sprites: [{ id: 'fx45_1', member: 'std_fx45_1_1' }],
                    overrides: [
                        {
                            name: 'iceskate',
                            override: posture,
                            frames: [
                                {
                                    bodyparts: [
                                        {
                                            id: Body.Torso,
                                            action:
                                                posture === Action.Walk
                                                    ? AvatarActionType.Move
                                                    : AvatarActionType.Default,
                                            items: [{ id: Part.Shoes, base: 'fx38_1' }],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ]);
            const assets = new AssetAliasCollection();
            const texture = new Texture({
                source: new TextureSource({ width: 8, height: 16 }),
            });
            const art = GraphicAsset.createAsset('test', '', texture, -10, -20);
            const lookup = vi.spyOn(assets, 'getAsset').mockReturnValue(art);
            const host = new FakeAvatarRasterHost();
            const image = new AvatarImage(
                structure,
                assets,
                new AvatarFigureContainer('hd-180-1.sh-300-61'),
                AvatarScaleType.Large,
                undefined,
                undefined,
                host,
            );
            try {
                for (const [action, prefix] of [
                    [Action.CarryObject, 'crr'],
                    [Action.UseObject, 'drk'],
                ] as const) {
                    image.initActionAppends();
                    image.appendAction(Action.Posture, posture);
                    image.appendAction(Action.CarryObject, 4);
                    if (action === Action.UseObject) image.appendAction(action, 4);
                    image.appendAction(Action.Effect, 45);
                    image.endActionAppends();
                    image.getImage(AvatarSetType.Full, false);
                    expect(
                        image.getSprites().some(sprite => sprite.id === 'fx45_1'),
                    ).toBe(true);
                    expect(
                        lookup.mock.calls.some(([name]) =>
                            name.includes('_sh_fx38_1_2_'),
                        ),
                    ).toBe(true);
                    expect(
                        lookup.mock.calls.some(([name]) =>
                            name.startsWith('h_' + prefix + '_ri_3_2_'),
                        ),
                    ).toBe(true);
                }
            } finally {
                image.dispose();
                host.flushReclaim();
                texture.destroy(true);
            }
            expect(host.leasesLive).toBe(0);
        },
    );
});
