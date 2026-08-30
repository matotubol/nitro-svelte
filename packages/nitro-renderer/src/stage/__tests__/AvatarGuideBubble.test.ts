import { AvatarGuideStatus, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import type { IAvatarAddition } from '../../room/object/visualization/avatar/additions';
import type { AvatarVisualization } from '../../room/object/visualization/avatar/AvatarVisualization';
import {
    FakeAvatarImage,
    makeAvatarHarness,
    makeAvatarTexture,
} from './AvatarVisualizationHarness';

// The invariant under test: one GuideStatusBubbleAddition per status CHANGE. The
// unguarded branch recreated the addition on every model tick while a guide
// session was active — a dispose+create churn per chat message or move.

const GUIDE_BUBBLE_ID = 7; // AvatarVisualization.GUIDE_BUBBLE_ID (private static)

const getGuideAddition = (
    visualization: AvatarVisualization,
): IAvatarAddition | undefined =>
    (
        visualization as unknown as { _additions: Map<number, IAvatarAddition> }
    )._additions.get(GUIDE_BUBBLE_ID);

const makeGuideHarness = () => {
    const harness = makeAvatarHarness();
    const image = new FakeAvatarImage();

    image.texture = makeAvatarTexture();
    harness.data.factory = () => image;

    return harness;
};

describe('AvatarVisualization guide status bubble', () => {
    it('creates the addition once and keeps it across unrelated model updates', () => {
        const harness = makeGuideHarness();

        harness.values.set(
            RoomObjectVariableEnum.FigureGuideStatus,
            AvatarGuideStatus.GUIDE,
        );
        harness.tick();

        const addition = getGuideAddition(harness.visualization);

        expect(addition).toBeDefined();

        for (let i = 0; i < 3; i++) {
            harness.bumpModel();
            harness.tick();
        }

        // same status: the exact same addition instance survives every model pass
        expect(getGuideAddition(harness.visualization)).toBe(addition);
    });

    it('replaces the addition when the status actually changes', () => {
        const harness = makeGuideHarness();

        harness.values.set(
            RoomObjectVariableEnum.FigureGuideStatus,
            AvatarGuideStatus.GUIDE,
        );
        harness.tick();

        const guideAddition = getGuideAddition(harness.visualization);

        harness.values.set(
            RoomObjectVariableEnum.FigureGuideStatus,
            AvatarGuideStatus.REQUESTER,
        );
        harness.bumpModel();
        harness.tick();

        const requesterAddition = getGuideAddition(harness.visualization);

        expect(requesterAddition).toBeDefined();
        expect(requesterAddition).not.toBe(guideAddition);
    });

    it('removes the addition when the status clears, and can re-add later', () => {
        const harness = makeGuideHarness();

        harness.values.set(
            RoomObjectVariableEnum.FigureGuideStatus,
            AvatarGuideStatus.GUIDE,
        );
        harness.tick();

        expect(getGuideAddition(harness.visualization)).toBeDefined();

        harness.values.set(
            RoomObjectVariableEnum.FigureGuideStatus,
            AvatarGuideStatus.NONE,
        );
        harness.bumpModel();
        harness.tick();

        expect(getGuideAddition(harness.visualization)).toBeUndefined();

        harness.values.set(
            RoomObjectVariableEnum.FigureGuideStatus,
            AvatarGuideStatus.GUIDE,
        );
        harness.bumpModel();
        harness.tick();

        expect(getGuideAddition(harness.visualization)).toBeDefined();
    });
});
