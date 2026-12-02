import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { IAssetAnimation, IAvatarImage, IFigureData } from '@nitrodevco/nitro-api';
import { AvatarBodyPartType, AvatarFigurePartType, AvatarGeometryType, AvatarSetType } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { ActiveActionData } from '../../avatar/actions/ActiveActionData';
import { AvatarAnimationLayerData } from '../../avatar/animation';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { buildAvatarResolutionGolden, buildStructure } from './avatarResolutionCorpus';
import { FakeAvatarImage } from './AvatarVisualizationHarness';

// Frozen output of the pre-rewrite avatar resolution layer over the corpus.
// Regenerate deliberately with UPDATE_AVATAR_GOLDEN=1 (never to paper over a diff).
const goldenPath = fileURLToPath(new URL('./fixtures/avatar-resolution.golden.json', import.meta.url));

describe('avatar resolution layer', () => {
    it('reproduces the frozen golden corpus byte-for-byte', () => {
        const actual = JSON.stringify(buildAvatarResolutionGolden());

        if (process.env.UPDATE_AVATAR_GOLDEN === '1' || !existsSync(goldenPath)) writeFileSync(goldenPath, actual);

        expect(actual).toBe(readFileSync(goldenPath, 'utf8'));
    });

    it('emits duplicate-free draw orders stable in membership across directions', () => {
        const structure = buildStructure();
        const unordered = new Set(structure.getBodyPartsUnordered(AvatarSetType.Full));

        for (const geometry of [AvatarGeometryType.Vertical, AvatarGeometryType.Sitting, AvatarGeometryType.Horizontal]) {
            // membership = avatar-set parts that exist in this geometry type; only the ORDER may vary by direction
            const membership = [...structure.getBodyParts(AvatarSetType.Full, geometry, 0)].sort();

            for (let direction = 0; direction < 8; direction++) {
                const ordered = structure.getBodyParts(AvatarSetType.Full, geometry, direction);

                expect(new Set(ordered).size, `${geometry} dir ${direction} has duplicates`).toBe(ordered.length);
                expect([...ordered].sort(), `${geometry} dir ${direction}`).toEqual(membership);

                for (const bodyPart of ordered) expect(unordered.has(bodyPart), `${geometry} dir ${direction}: ${bodyPart}`).toBe(true);
            }
        }
    });

    it('never emits a part type hidden by the figure set', () => {
        const structure = buildStructure();
        const avatar = { probe: 'hidden' } as unknown as IAvatarImage;
        // ch-267 hides ls/rs, ha-1013 hides hr/hrb
        const container = new AvatarFigureContainer('hd-180-1.hr-100-40.ch-267-61.lg-270-62.ha-1013-92');
        const action = structure.sortActions([new ActiveActionData('std' as never, -1, 0)])[0];

        for (const bodyPart of structure.getBodyPartsUnordered(AvatarSetType.Full)) {
            for (let direction = 0; direction < 8; direction++) {
                const parts = structure.getParts(bodyPart, container, action, AvatarGeometryType.Vertical, direction, [], avatar);

                for (const part of parts) expect(['ls', 'rs', 'hr', 'hrb']).not.toContain(part.partType);
            }
        }
    });

    it('resolves part colors from the set-type palette', () => {
        const structure = buildStructure();
        const container = new AvatarFigureContainer('hd-180-2.ch-3030-61-92');

        expect(structure.getPartColor(container, 'hd' as AvatarFigurePartType, 0)?.rgb).toBe(parseInt('F4AC54', 16));
        expect(structure.getPartColor(container, 'ch' as AvatarFigurePartType, 0)?.rgb).toBe(parseInt('1E7295', 16));
        expect(structure.getPartColor(container, 'ch' as AvatarFigurePartType, 1)?.rgb).toBe(parseInt('9F2B31', 16));
        expect(structure.getPartColor(container, 'lg' as AvatarFigurePartType, 0)).toBeUndefined();
    });

    it('drops actions prevented by a higher action and keeps precedence order', () => {
        const structure = buildStructure();
        const sorted = structure.sortActions([
            new ActiveActionData('lay' as never, -1, 0),
            new ActiveActionData('fx' as never, 101, 0),
            new ActiveActionData('wave' as never, -1, 0),
        ]);

        expect(sorted.map(action => action.type)).not.toContain('fx');

        for (let i = 1; i < sorted.length; i++) {
            expect(sorted[i - 1].definition!.precedence).toBeGreaterThanOrEqual(sorted[i].definition!.precedence);
        }
    });

    it('resolves fx add-parts through their aligned body parts with the fx layer data', () => {
        const structure = buildStructure();
        const avatar = { probe: 'fx-adds' } as unknown as IAvatarImage;
        const container = new AvatarFigureContainer('hd-180-1.hr-100-40.ch-210-61.lg-270-62');
        const action = new ActiveActionData('fx' as never, 101, 0);

        action.definition = structure.getActionDefinition('AvatarEffect');

        const animation = structure.getAnimation('fx.101')!;

        expect(structure.getActiveBodyPartIds(action, avatar)).toEqual(expect.arrayContaining([AvatarBodyPartType.Behind, AvatarBodyPartType.Top, AvatarBodyPartType.Torso, AvatarBodyPartType.Head]));
        expect(animation.getAnimatedBodyPartIds(0)).toEqual(expect.arrayContaining([AvatarBodyPartType.Behind, AvatarBodyPartType.Top]));

        // cape mounts behind: partId from the action parameter, blended add, fx-typed layer
        const behindParts = structure.getParts(AvatarBodyPartType.Behind, container, action, AvatarGeometryType.Vertical, 0, animation.removeData, avatar);

        expect(behindParts.map(part => part.partType)).toEqual(['cape']);
        expect(behindParts[0].partId).toBe(101);
        expect(behindParts[0].isBlendable).toBe(true);

        const capeLayer = animation.getLayerData(0, AvatarBodyPartType.Behind)!;

        expect(capeLayer.type).toBe(AvatarAnimationLayerData.FX);
        expect(capeLayer.base).toBe(2);
        expect(animation.directionData?.offset).toBe(2);

        // torso keeps its own bodypart layer offsets alongside the fx layers
        const torsoLayer = animation.getLayerData(0, AvatarBodyPartType.Torso)!;

        expect([torsoLayer.dx, torsoLayer.dy, torsoLayer.dd]).toEqual([2, 1, 1]);

        // halo: empty base takes the static part id; its layer only exists while its fx frame runs
        const topParts = structure.getParts(AvatarBodyPartType.Top, container, action, AvatarGeometryType.Vertical, 0, animation.removeData, avatar);

        expect(topParts.map(part => part.partType)).toEqual(['halo']);
        expect(topParts[0].partId).toBe(1);
        expect(animation.getLayerData(1, AvatarBodyPartType.Top)).toBeDefined();
        expect(animation.getLayerData(2, AvatarBodyPartType.Top)).toBeUndefined();

        structure.removeDynamicItems(avatar);
    });

    it.each(['fx38_1', 'fx39_1', 'fx55_1', 'fx56_1'])(
        'replaces the figure shoes with the named skate asset %s',
        base => {
            const structure = buildStructure();
            const layer = new AvatarAnimationLayerData(
                {
                    id: AvatarBodyPartType.Torso,
                    items: [{ id: AvatarFigurePartType.Shoes, base }],
                },
                AvatarAnimationLayerData.BODYPART,
                structure.getActionDefinition('Default'),
            );
            const parts = structure.getParts(
                AvatarBodyPartType.Torso,
                new AvatarFigureContainer('hd-180-1.lg-270-62.sh-300-61'),
                layer.action!,
                AvatarGeometryType.Vertical,
                2,
                [],
                new FakeAvatarImage(),
                layer.items,
            );

            const shoes = parts.filter(part => part.partType === AvatarFigurePartType.Shoes);

            expect(shoes.map(part => part.partId)).toEqual([base]);
        },
    );

    it('strips fx-removed part types from the figure resolve', () => {
        const structure = buildStructure();
        const avatar = { probe: 'fx-removes' } as unknown as IAvatarImage;

        // corpus figuredata has no ri set type; inject one so a carried item can resolve at all
        structure.injectFigureData({
            palettes: [],
            setTypes: [{ type: 'ri', paletteId: 3, sets: [{ id: 9001, gender: 'U', club: 0, colorable: false, selectable: true, parts: [{ id: 1, type: 'ri', colorable: false, index: 0, colorindex: 0 }] }] }],
        } as unknown as IFigureData);

        const container = new AvatarFigureContainer('hd-180-1.ri-9001-');
        const action = new ActiveActionData('fx' as never, 101, 0);

        action.definition = structure.getActionDefinition('AvatarEffect');

        const animation = structure.getAnimation('fx.101')!;

        expect(animation.removeData).toEqual(['ri']);

        const kept = structure.getParts(AvatarBodyPartType.RightItem, container, action, AvatarGeometryType.Vertical, 0, [], avatar);
        const removed = structure.getParts(AvatarBodyPartType.RightItem, container, action, AvatarGeometryType.Vertical, 0, animation.removeData, avatar);

        expect(kept.map(part => part.partType)).toEqual(['ri']);
        expect(removed.map(part => part.partType)).toEqual([]);

        structure.removeDynamicItems(avatar);
    });

    it('appends effect add-parts copy-on-write, isolating avatars from each other', () => {
        const structure = buildStructure();

        // hazard witness: an animation whose action has a SHARED parsed activePartSet
        // (Dance/figure) plus an effect add — the dynamic-part append must not write through
        structure.registerAnimations([{
            name: 'dance.909',
            adds: [{ id: 'aura', align: 'torso', base: '1' }],
            frames: [{ bodyparts: [{ id: 'torso', action: 'Dance', frame: 0 }], fxs: [{ id: 'aura', action: 'Default', frame: 0 }] }],
        }] as unknown as IAssetAnimation[]);

        const avatarA = { probe: 'cow-a' } as unknown as IAvatarImage;
        const avatarB = { probe: 'cow-b' } as unknown as IAvatarImage;
        const container = new AvatarFigureContainer('hd-180-1.hr-100-40.ch-210-61.lg-270-62');
        const danceDefinition = structure.getActionDefinition('Dance')!;
        const action = new ActiveActionData('dance' as never, 909, 0);

        action.definition = danceDefinition;

        const parsed = structure.partData.getActivePartSet(danceDefinition)!.parts;
        const frozen = [...parsed];

        // mount the add for avatar A only, then resolve torso for both avatars
        structure.getActiveBodyPartIds(action, avatarA);

        const partsBefore = structure.getParts(AvatarBodyPartType.Torso, container, action, AvatarGeometryType.Vertical, 0, [], avatarB).map(part => part.partType);

        for (let index = 0; index < 3; index++) {
            const partsA = structure.getParts(AvatarBodyPartType.Torso, container, action, AvatarGeometryType.Vertical, 0, [], avatarA).map(part => part.partType);

            expect(partsA).toContain('aura');
        }

        // the parsed array is untouched and avatar B never sees A's mounted part
        expect(parsed).toEqual(frozen);

        const partsAfter = structure.getParts(AvatarBodyPartType.Torso, container, action, AvatarGeometryType.Vertical, 0, [], avatarB).map(part => part.partType);

        expect(partsAfter).not.toContain('aura');
        expect(partsAfter).toEqual(partsBefore);

        structure.removeDynamicItems(avatarA);
        structure.removeDynamicItems(avatarB);
    });

    it('survives malformed figures without throwing', () => {
        const structure = buildStructure();
        const avatar = { probe: 'malformed' } as unknown as IAvatarImage;
        for (const figure of ['', 'garbage', 'hd', 'hd-', 'hd-abc-def', 'zz-1-1.yy-2-2', 'hd-180-1.wa-2007-']) {
            const container = new AvatarFigureContainer(figure);
            const action = structure.sortActions([new ActiveActionData('std' as never, -1, 0)])[0];

            for (const bodyPart of structure.getBodyPartsUnordered(AvatarSetType.Full)) {
                expect(() => structure.getParts(bodyPart, container, action, AvatarGeometryType.Vertical, 2, [], avatar)).not.toThrow();
            }
        }
    });
});
