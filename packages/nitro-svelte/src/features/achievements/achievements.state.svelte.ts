import {
    GetAchievementsComposer,
    GetBadgePointLimitsComposer,
    type AchievementData,
    type HabboAchievementNotificationMessageType,
} from '@nitrodevco/nitro-packets';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { showNotification } from '#base/features/notifications/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';

class AchievementsState {
    entries = $state.raw<AchievementData[]>([]);
    score = $state(0);
    status = $state<'idle' | 'loading' | 'ready' | 'failed'>('idle');
    selectedId = $state(0);
    category = $state('');
    unseen = $state.raw<number[]>([]);
    private announced = new Set<string>();
    private timers = new TimerBag();

    receiveAward(data: HabboAchievementNotificationMessageType): void {
        const key = data.achievementId + '/' + data.level;
        if (
            data.achievementId < 1 ||
            data.level < 1 ||
            !data.badgeCode ||
            this.announced.has(key)
        )
            return;
        this.announced.add(key);
        const name = i18n.badgeName(data.badgeCode);
        showNotification({
            message: i18n.t(
                'notification.new.achievement',
                'Achievement unlocked: %achievement_name%',
                { achievement_name: name },
            ),
            icon: { badgeCode: data.badgeCode },
            onOpen: () => {
                this.pick(data.category, data.achievementId);
                windows.show('achievements');
            },
        });
    }
    pick(category: string, id: number): void {
        this.category = category;
        this.selectedId = id;
    }
    back(): void {
        this.unseen = this.unseen.filter(
            id =>
                this.entries.find(item => item.achievementId === id)?.category !==
                this.category,
        );
        this.pick('', 0);
    }
    closeBrowser(): void {
        this.unseen = [];
        this.pick('', 0);
    }

    request(): void {
        if (!socket.isAuthenticated || this.status === 'loading') return;
        this.status = 'loading';
        this.timers.disposeAll();
        this.timers.timeout(() => {
            this.status = 'failed';
        }, 10000);
        socket.send(new GetAchievementsComposer({}));
    }
    load(entries: AchievementData[]): void {
        this.timers.disposeAll();
        this.entries = entries;
        this.status = 'ready';
    }
    update(entry: AchievementData): void {
        if (this.status !== 'ready') return;
        const index = this.entries.findIndex(
            item => item.achievementId === entry.achievementId,
        );
        const previous = this.entries[index];
        if (
            index >= 0 &&
            entry.achievementId !== this.selectedId &&
            !this.unseen.includes(entry.achievementId) &&
            (previous.current !== entry.current ||
                previous.level !== entry.level ||
                previous.finalLevel !== entry.finalLevel)
        )
            this.unseen = [...this.unseen, entry.achievementId];
        this.entries =
            index < 0 ? [...this.entries, entry] : this.entries.with(index, entry);
    }
    reset(): void {
        this.announced.clear();
        this.closeBrowser();
        this.timers.disposeAll();
        this.entries = [];
        this.score = 0;
        this.status = 'idle';
    }
}

export const achievements = new AchievementsState();

export function requestBadgePointLimits(): void {
    socket.send(new GetBadgePointLimitsComposer({}));
}
