import {
    HabboAchievementNotificationMessage,
    AchievementEventMessage,
    AchievementsEventMessage,
    AchievementsScoreEventMessage,
    BadgePointLimitsEventMessage,
} from '@nitrodevco/nitro-packets';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { listen } from '#base/runtime/net/listen.svelte';
import { achievements } from '../achievements.state.svelte';

export function achievementsHandler(): void {
    $effect(() => {
        const reset = () => {
            achievements.reset();
            i18n.setBadgePointLimits();
        };
        const unsubscribe = connectionScope.onReset(reset);
        return () => {
            unsubscribe();
            reset();
        };
    });
    listen(BadgePointLimitsEventMessage, data => i18n.setBadgePointLimits(data.limits));
    listen(AchievementsEventMessage, data => achievements.load(data.achievements));
    listen(AchievementEventMessage, data => achievements.update(data.achievement));
    listen(HabboAchievementNotificationMessage, data =>
        achievements.receiveAward(data),
    );
    listen(AchievementsScoreEventMessage, data => {
        achievements.score = data.score;
    });
}
