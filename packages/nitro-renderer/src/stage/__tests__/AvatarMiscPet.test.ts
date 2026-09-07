import {
    AvatarActionStateType,
    AvatarBodyPartType,
    AvatarFigurePartType,
    AvatarGeometryType,
    AvatarSetType,
    type IAvatarImage,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { ActiveActionData } from '../../avatar/actions/ActiveActionData';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import { HabboAvatarAnimations } from '../../avatar/data/HabboAvatarAnimations';
import { HabboAvatarGeometry } from '../../avatar/data/HabboAvatarGeometry';
import { HabboAvatarPartSets } from '../../avatar/data/HabboAvatarPartSets';
import { AvatarModelGeometry } from '../../avatar/geometry/AvatarModelGeometry';
import { buildStructure } from './avatarResolutionCorpus';
import reference from './fixtures/avatarMiscPetReference.json';

// Extracted from HabboAvatarPartSets (188), Geometry (195), Animation (213)
// in the supplied AS3 decompilation. Expected data is independent of the runtime tables.
describe('AS3 MISC/PET avatar metadata', () => {
    it('registers every source part, mirrored counterpart and active action set', () => {
        for (const expected of reference.partSet) {
            expect(
                HabboAvatarPartSets.partSet.find(
                    part => String(part.setType) === expected.setType,
                ),
            ).toEqual(expected);
        }
        const types = new Set(reference.partSet.map(part => part.setType));
        for (const expected of reference.activePartSets) {
            const actual = HabboAvatarPartSets.activePartSets.find(
                set => String(set.id) === expected.id,
            );
            expect(
                actual?.activeParts
                    .filter(part => types.has(part.setType))
                    .map(part => part.setType),
            ).toEqual(expected.parts);
        }
    });

    it('preserves source geometry coordinates, radii, normals and explicit body order', () => {
        for (const expected of reference.geometry) {
            const actual = HabboAvatarGeometry.types.find(
                type => String(type.id) === expected.id,
            );
            for (const body of expected.bodyParts) {
                const actualBody = actual?.bodyParts?.find(
                    part => String(part.id) === body.id,
                );
                const { items, ...geometry } = body;
                if (body.id === 'petl' || body.id === 'petr')
                    expect(actualBody).toMatchObject(geometry);
                for (const item of items) {
                    expect(
                        actualBody?.items?.find(part => String(part.id) === item.id),
                    ).toEqual(item);
                }
            }
        }
    });

    it('preserves every source action frame, definition and repeat count', () => {
        for (const expected of reference.animations) {
            const actual = HabboAvatarAnimations.find(
                action => action.id === expected.id,
            );
            for (const part of expected.parts) {
                expect(
                    actual?.parts.find(
                        candidate => String(candidate.setType) === part.setType,
                    ),
                ).toEqual(part);
            }
        }
    });

    it.each([
        AvatarGeometryType.Vertical,
        AvatarGeometryType.Sitting,
        AvatarGeometryType.Horizontal,
        AvatarGeometryType.SnowwarsHorizontal,
    ])(
        'orders the pet before its matching arm at all eight angles in %s',
        geometryType => {
            const geometry = new AvatarModelGeometry(HabboAvatarGeometry);
            for (let direction = 0; direction < 8; direction++) {
                const order = geometry.getBodyPartsAtAngle(
                    AvatarSetType.Full,
                    direction * 45,
                    geometryType,
                );
                for (const [pet, arm] of [
                    [AvatarBodyPartType.PetLeft, AvatarBodyPartType.LeftArm],
                    [AvatarBodyPartType.PetRight, AvatarBodyPartType.RightArm],
                ]) {
                    expect(order.indexOf(pet)).toBeGreaterThanOrEqual(0);
                    expect(order.indexOf(pet) + 1).toBe(order.indexOf(arm));
                }
                expect(new Set(order).size).toBe(order.length);
                const cached = geometry.getBodyPartsAtAngle(
                    AvatarSetType.Full,
                    direction * 45,
                    geometryType,
                );
                expect(cached).toEqual(order);
                order.pop();
                expect(
                    geometry.getBodyPartsAtAngle(
                        AvatarSetType.Full,
                        direction * 45,
                        geometryType,
                    ),
                ).toEqual(cached);
            }
        },
    );
});

describe('MISC/PET figure resolution', () => {
    it.each([
        AvatarActionStateType.Stand,
        AvatarActionStateType.Walk,
        AvatarActionStateType.Sit,
        AvatarActionStateType.Lay,
        AvatarActionStateType.Wave,
    ])(
        'resolves all accessory layers and source action frames in %s at eight directions',
        state => {
            const structure = buildStructure();
            const accessoryTypes = [
                AvatarFigurePartType.Misc,
                AvatarFigurePartType.MiscLeft,
                AvatarFigurePartType.MiscRight,
                AvatarFigurePartType.Pet,
                AvatarFigurePartType.PetLeft,
                AvatarFigurePartType.PetRight,
            ];
            structure.injectFigureData({
                setTypes: [
                    {
                        type: AvatarFigurePartType.Misc,
                        paletteId: 1,
                        sets: [
                            {
                                id: 90001,
                                parts: accessoryTypes
                                    .slice(0, 3)
                                    .map((type, index) => ({ id: 90001, type, index })),
                            },
                        ],
                    },
                    {
                        type: AvatarFigurePartType.Pet,
                        paletteId: 1,
                        sets: [
                            {
                                id: 90002,
                                parts: accessoryTypes
                                    .slice(3)
                                    .map((type, index) => ({ id: 90002, type, index })),
                            },
                        ],
                    },
                ],
            });
            const figure = new AvatarFigureContainer('hd-180-1.mc-90001.pt-90002');
            const avatar = {} as IAvatarImage;
            const action = structure.sortActions([
                new ActiveActionData(state, -1, 0),
            ])[0];
            expect(action.definition).toBeDefined();
            const definition = action.definition!;
            const expectedAnimation = reference.animations.find(
                animation => animation.id === String(definition.id),
            );
            expect(expectedAnimation).toBeDefined();
            for (let direction = 0; direction < 8; direction++) {
                const parts = structure
                    .getBodyParts(
                        AvatarSetType.Full,
                        definition.geometryType,
                        direction,
                    )
                    .flatMap(bodyPart =>
                        structure.getParts(
                            bodyPart,
                            figure,
                            action,
                            definition.geometryType,
                            direction,
                            [],
                            avatar,
                        ),)
                    .filter(part => accessoryTypes.includes(part.partType));
                expect(parts.map(part => part.partType).sort()).toEqual(
                    [...accessoryTypes].sort(),
                );
                for (const part of parts) {
                    const frames = expectedAnimation?.parts.find(
                        track => track.setType === String(part.partType),
                    )?.frames;
                    if (!frames) continue;
                    for (let frame = 0; frame < frames.length; frame++) {
                        expect(
                            part.getFrameDefinition(frame)?.assetPartDefinition,
                        ).toBe(frames[frame].assetPartDefinition);
                        expect(part.getFrameIndex(frame)).toBe(frames[frame].number);
                    }
                }
            }
        },
    );
});

describe('AS3 explicit geometry ordering', () => {
    it('applies after rules after depth sorting and removes a part whose target is absent', () => {
        const config = structuredClone(HabboAvatarGeometry);
        const vertical = config.types.find(
            type => type.id === AvatarGeometryType.Vertical,
        )!;
        config.types = [vertical];
        const pet = vertical.bodyParts.find(
            part => part.id === AvatarBodyPartType.PetLeft,
        )!;
        pet.orderBefore = undefined;
        pet.orderAfter = AvatarBodyPartType.LeftArm;
        const geometry = new AvatarModelGeometry(config);
        for (let direction = 0; direction < 8; direction++) {
            const order = geometry.getBodyPartsAtAngle(
                AvatarSetType.Full,
                direction * 45,
                AvatarGeometryType.Vertical,
            );
            expect(order.indexOf(AvatarBodyPartType.PetLeft)).toBe(
                order.indexOf(AvatarBodyPartType.LeftArm) + 1,
            );
        }
        vertical.bodyParts = vertical.bodyParts.filter(
            part => part.id !== AvatarBodyPartType.LeftArm,
        );
        const missingTarget = new AvatarModelGeometry(config);
        expect(
            missingTarget.getBodyPartsAtAngle(
                AvatarSetType.Full,
                0,
                AvatarGeometryType.Vertical,
            ),
        ).not.toContain(AvatarBodyPartType.PetLeft);
    });
});
