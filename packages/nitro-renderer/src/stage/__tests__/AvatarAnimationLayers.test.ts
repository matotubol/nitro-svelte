import { AvatarBodyPartType as Body } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { Animation } from '../../avatar/animation/Animation';
import { AvatarStructure } from '../../avatar/AvatarStructure';

describe('AS3 animation layer activation', () => {
    it('keeps offset-only body and aligned effect layers without an action override', () => {
        const animation = new Animation(new AvatarStructure(), {
            name: 'dance.test',
            adds: [{ id: 'cape', align: Body.Torso, base: '' }],
            frames: [
                {
                    repeats: 2,
                    bodyparts: [{ id: Body.LeftArm, frame: 3, dx: 2, dy: -1, dd: 1 }],
                    fxs: [{ id: 'cape', frame: 4, dx: -3, dy: 2 }],
                },
            ],
        });

        expect(animation.frameCount()).toBe(2);
        for (const frame of [0, 1, 2]) {
            expect(animation.getAnimatedBodyPartIds(frame)).toEqual([
                Body.LeftArm,
                Body.Torso,
            ]);
            expect(animation.getLayerData(frame, Body.LeftArm)).toMatchObject({
                animationFrame: 3,
                dx: 2,
                dy: -1,
                dd: 1,
                action: undefined,
            });
            expect(animation.getLayerData(frame, Body.Torso)).toMatchObject({
                animationFrame: 4,
                dx: -3,
                dy: 2,
                action: undefined,
            });
        }
    });
});
