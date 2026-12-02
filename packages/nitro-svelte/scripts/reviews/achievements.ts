import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import type { AchievementData } from '@nitrodevco/nitro-packets';
import { NotificationStack } from '../../src/features/notifications';
import { purseDockClearance } from '../../src/features/user';
import FeatureHost from '../../src/app/FeatureHost.svelte';
import { achievements } from '../../src/features/achievements/achievements.state.svelte';
import { windows } from '../../src/runtime/windows/windows.state.svelte';
import { config } from '../../src/runtime/config/config.state.svelte';
import { i18n } from '../../src/runtime/localization/i18n.state.svelte';

const response = await fetch('/config/nitro-config.json');
const settings = await response.json();
config.set(settings);
const texts = await fetch(settings['gamedata.urls.externalTexts'])
    .then(r => r.json())
    .catch(() => ({}));
i18n.merge(texts);
const base: AchievementData = {
    achievementId: 4,
    level: 2,
    badgeCode: 'ACH_Login2',
    start: 5,
    target: 8,
    current: 6,
    state: 1,
    levelCount: 20,
    finalLevel: false,
    category: 'identity',
    subCategory: 'all',
    displayMethod: 0,
    rewardPoints: 0,
    rewardPointType: 0,
};
achievements.load([
    base,
    {
        ...base,
        achievementId: 11,
        level: 1,
        badgeCode: 'ACH_RegistrationDuration1',
        start: 0,
        target: 1,
        current: 0,
    },
    {
        ...base,
        achievementId: 19,
        badgeCode: 'ACH_AllTimeHotelPresence2',
        start: 30,
        target: 60,
        current: 40,
    },
]);
achievements.score = 20;
mountReview(FeatureHost, { target: document.getElementById('root')! });
mountReview(NotificationStack, {
    target: document.getElementById('root')!,
    props: { top: purseDockClearance },
});
if (new URLSearchParams(location.search).has('award')) {
    achievements.receiveAward({
        type: 1,
        level: 1,
        badgeId: 42,
        badgeCode: 'ACH_Login1',
        pointsTotal: 10,
        levelRewardPoints: 0,
        levelRewardPointType: 0,
        bonusPoints: 0,
        achievementId: 4,
        removedBadgeCode: '',
        category: 'identity',
        showDialogToUser: true,
        ownerCount: 0,
        badgeRarityId: 0,
    });
} else windows.show('achievements');
