import { RoomObjectHighlightEnum, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import { beforeEach, describe, expect, it } from 'vitest';

import {
    highlightTint,
    isHighlighted,
    toHighlight,
} from '../../room/object/visualization/RoomObjectHighlight';
import type { ChangeTrackedSprite } from '../../room/object/visualization/RoomObjectSprite';
import { SpriteDirtyFlags } from '../../room/object/visualization/RoomObjectSprite';
import { makeAvatarHarness } from './AvatarVisualizationHarness';

const WHITE = 0xffffff;

/*
 * The editor's "which one do you mean" highlight (D-W22). It is a tint carried by the
 * object's own sprite records, so these two things have to hold: the record says something
 * different while the object is highlighted and goes back to itself afterwards, and a
 * steady highlighted frame allocates no filter — the reason a tint was chosen over an
 * outline in the first place.
 */
describe('room object highlight', () => {
    describe('the tint', () => {
        it('leaves a colour alone when nothing is highlighted', () => {
            expect(highlightTint(0x336699, RoomObjectHighlightEnum.None, 0)).toBe(
                0x336699,
            );
            expect(isHighlighted(RoomObjectHighlightEnum.None)).toBe(false);
        });

        it('casts a white sprite toward the highlight, and casts the focused one harder', () => {
            const member = highlightTint(WHITE, RoomObjectHighlightEnum.Member, 0);
            const focused = highlightTint(WHITE, RoomObjectHighlightEnum.Focused, 0);

            // a tint can only take light away, which is what makes it work on white furni
            expect(member).not.toBe(WHITE);
            expect(focused).not.toBe(member);
            expect(focused & 0xff0000).toBeLessThan(member & 0xff0000);
        });

        it('pulses: the same level at two moments is two colours', () => {
            const early = highlightTint(WHITE, RoomObjectHighlightEnum.Member, 0);
            const later = highlightTint(WHITE, RoomObjectHighlightEnum.Member, 275);

            expect(later).not.toBe(early);
        });

        it('reads anything that is not a lit level as no highlight', () => {
            expect(toHighlight(undefined)).toBe(RoomObjectHighlightEnum.None);
            expect(toHighlight(7)).toBe(RoomObjectHighlightEnum.None);
            expect(toHighlight(RoomObjectHighlightEnum.Focused)).toBe(
                RoomObjectHighlightEnum.Focused,
            );
        });
    });

    describe('on a room object', () => {
        let harness: ReturnType<typeof makeAvatarHarness>;

        beforeEach(() => {
            harness = makeAvatarHarness();
            harness.tick();
        });

        it('carries the highlight on the sprite record while it is set, and drops it after', () => {
            const sprite = harness.avatarSprite();

            expect(sprite.color).toBe(WHITE);

            harness.values.set(
                RoomObjectVariableEnum.ObjectHighlight,
                RoomObjectHighlightEnum.Member,
            );
            harness.bumpModel();
            harness.tick();

            expect(sprite.color).not.toBe(WHITE);

            harness.values.set(
                RoomObjectVariableEnum.ObjectHighlight,
                RoomObjectHighlightEnum.None,
            );
            harness.bumpModel();
            harness.tick();

            expect(sprite.color).toBe(WHITE);
        });

        it('allocates no filter on a steady highlighted frame', () => {
            harness.values.set(
                RoomObjectVariableEnum.ObjectHighlight,
                RoomObjectHighlightEnum.Focused,
            );
            harness.bumpModel();
            harness.tick();

            // the record's dirty classes are the contract ObjectNode reads it through
            const sprite = harness.avatarSprite() as ChangeTrackedSprite;

            sprite.consumeDirty();

            let dirty = 0;

            for (let frame = 0; frame < 8; frame++) {
                harness.tick();

                dirty |= sprite.consumeDirty();
            }

            expect(sprite.filters).toHaveLength(0);
            expect(dirty & SpriteDirtyFlags.FILTERS).toBe(0);
        });
    });

    describe('the secondary level (D-E40)', () => {
        it('is lit, holds steady across time, and is a different cast from a member', () => {
            expect(isHighlighted(RoomObjectHighlightEnum.Secondary)).toBe(true);
            expect(toHighlight(RoomObjectHighlightEnum.Secondary)).toBe(
                RoomObjectHighlightEnum.Secondary,
            );

            const early = highlightTint(WHITE, RoomObjectHighlightEnum.Secondary, 0);
            const later = highlightTint(WHITE, RoomObjectHighlightEnum.Secondary, 275);
            const member = highlightTint(WHITE, RoomObjectHighlightEnum.Member, 0);

            expect(early).not.toBe(WHITE);
            expect(later).toBe(early);
            expect(early).not.toBe(member);
            // green-cast, so it is never mistaken for the cyan the answering field pulses in
            expect((early >> 8) & 0xff).toBeGreaterThan(early & 0xff);
            expect(member & 0xff).toBeGreaterThan((member >> 8) & 0xff);
        });
    });
});
