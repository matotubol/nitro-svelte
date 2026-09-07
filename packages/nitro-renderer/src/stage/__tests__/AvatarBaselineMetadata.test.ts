import { describe, expect, it } from 'vitest';

import { HabboAvatarActionsDefault } from '../../avatar/data/HabboAvatarActionsDefault';
import { HabboAvatarAnimations } from '../../avatar/data/HabboAvatarAnimations';
import { HabboAvatarGeometry } from '../../avatar/data/HabboAvatarGeometry';
import { HabboAvatarPartSets } from '../../avatar/data/HabboAvatarPartSets';
import reference from './fixtures/avatarBaselineReference.json';

// Independently normalized from supplied AS3 binary XML 188/195/213 and
// action offsets 159/166. Ordering is retained: equal-depth parts keep source order.
describe('AS3 baseline avatar metadata parity', () => {
    it('matches every active set and mirrored or removed part definition', () => {
        expect(HabboAvatarPartSets).toEqual(reference.HabboAvatarPartSets);
    });
    it('matches all body and item coordinates, radii, normals, explicit ordering and canvases', () => {
        expect(HabboAvatarGeometry).toEqual(reference.HabboAvatarGeometry);
    });
    it('matches every action track, frame, repeat and direction offset without extra overriding tracks', () => {
        expect(HabboAvatarAnimations).toEqual(reference.HabboAvatarAnimations);
    });
    it('matches authored lay and swim action offsets', () => {
        expect(HabboAvatarActionsDefault.actionOffsets).toEqual(reference.actionOffsets);
    });
});
