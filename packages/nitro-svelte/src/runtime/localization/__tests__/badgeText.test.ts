import { expect, it } from 'vitest';

import { I18nState } from '../i18n.state.svelte';

it('updates badge templates as thresholds arrive and prefers the tier-specific text', () => {
    const texts = new I18nState();
    texts.merge({
        badge_name_ACH_RespectEarned: 'Respected Habbo %roman%',
        badge_desc_ACH_RespectEarned: 'For earning respect %% times.',
        badge_desc_ACH_RespectEarned1: 'For earning respect %limit% time.',
        badge_desc_BADGE: 'A regular badge %%',
    });

    expect(texts.badgeName('ACH_RespectEarned10')).toBe('Respected Habbo X');
    expect(texts.badgeDescription('ACH_RespectEarned10')).toBe('');
    expect(texts.badgeDescription('ACH_RespectEarned10', 1100)).toBe(
        'For earning respect 1100 times.',
    );

    texts.setBadgePointLimits(
        new Map([
            ['ACH_RespectEarned1', 1],
            ['ACH_RespectEarned10', 1166],
            ['ACH_RespectExpert', 2000],
        ]),
    );
    texts.merge({ badge_desc_ACH_RespectExpert: 'Earn respect %limit% times.' });
    expect(texts.badgeDescription('ACH_RespectEarned10', 1100)).toBe(
        'For earning respect 1166 times.',
    );
    expect(texts.badgeDescription('ACH_RespectEarned1')).toBe(
        'For earning respect 1 time.',
    );
    expect(texts.badgeDescription('ACH_RespectExpert')).toBe(
        'Earn respect 2000 times.',
    );
    expect(texts.badgeDescription('BADGE')).toBe('A regular badge %%');
});
