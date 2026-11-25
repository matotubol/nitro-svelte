import {
    HabboAchievementNotificationMessage,
    AchievementEventMessage,
    AchievementsEventMessage,
    AchievementsScoreEventMessage,
} from '@nitrodevco/nitro-packets';
import { connectionScope } from '#base/runtime/session/scopes';
import { listen } from '#base/runtime/net/listen.svelte';
import { achievements } from '../achievements.state.svelte';

export function achievementsHandler(): void {
    $effect(() => {
        const unsubscribe = connectionScope.onReset(() => achievements.reset());
        return () => {
            unsubscribe();
            achievements.reset();
        };
    });
    listen(AchievementsEventMessage, data => achievements.load(data.achievements));
    listen(AchievementEventMessage, data => achievements.update(data.achievement));
    listen(HabboAchievementNotificationMessage, data =>
        achievements.receiveAward(data),
    );
    listen(AchievementsScoreEventMessage, data => {
        achievements.score = data.score;
    });
}
