import {
    AvatarActionStateType,
    AvatarActionStateTypeUtilities,
    AvatarBodyPartType,
    AvatarExpressionEnum,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { AvatarStructure } from '../../avatar/AvatarStructure';
import { avatarSixSevenAnimation } from '../../avatar/data/avatarSixSevenAnimation';
import { HabboAvatarActions } from '../../avatar/data/HabboAvatarActions';
import { HabboAvatarActionsDefault } from '../../avatar/data/HabboAvatarActionsDefault';

describe('decompiled expression 67', () => {
    it('maps the exact wire ID and source timeout without remapping existing expressions', () => {
        expect(AvatarExpressionEnum.SixSeven).toBe(67);
        expect(AvatarActionStateTypeUtilities.getExpression(67)).toBe(
            AvatarActionStateType.SixSeven,
        );
        expect(
            AvatarActionStateTypeUtilities.getExpressionId(
                AvatarActionStateType.SixSeven,
            ),
        ).toBe(67);
        expect(AvatarActionStateTypeUtilities.getExpressionTimeout(67)).toBe(990);
        expect(AvatarActionStateTypeUtilities.getExpression(6)).toBe(
            AvatarActionStateType.Dance,
        );
    });

    it('registers the source body-part animation against existing avatar actions', () => {
        const structure = new AvatarStructure();
        structure.actionManager.updateActions(HabboAvatarActionsDefault);
        structure.actionManager.updateActions(HabboAvatarActions);
        structure.registerAnimations([avatarSixSevenAnimation]);
        const animation = structure.getAnimation('dance.67');
        expect(animation?.frameCount()).toBe(14);
        expect(animation?.getAnimatedBodyPartIds(0)).toEqual([
            AvatarBodyPartType.LeftArm,
            AvatarBodyPartType.Torso,
            AvatarBodyPartType.Head,
            AvatarBodyPartType.RightArm,
        ]);
        expect(animation?.getLayerData(0, AvatarBodyPartType.LeftArm)?.dx).toBe(-1);
        expect(animation?.getLayerData(1, AvatarBodyPartType.RightArm)?.dy).toBe(1);
    });
});
