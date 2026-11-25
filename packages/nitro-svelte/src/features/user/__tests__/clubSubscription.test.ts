import { ClubLevelEnum } from '@nitrodevco/nitro-api';
import { afterEach, expect, it, vi } from 'vitest';
import { user } from '../user.state.svelte';

afterEach(() => {
    user.reset();
    vi.useRealTimers();
});

it('keeps a renewed membership active across the old deadline and expires it once', () => {
    vi.useFakeTimers();
    user.setClubSubscription(true, 1, true);
    vi.advanceTimersByTime(30_000);
    user.setClubSubscription(true, 1441, true);
    vi.advanceTimersByTime(60_000);
    expect(user.clubLevel).toBe(ClubLevelEnum.Vip);
    expect(user.clubDaysRemaining).toBe(1);
    vi.advanceTimersByTime(86_400_000);
    expect(user.clubLevel).toBe(ClubLevelEnum.None);
    expect(user.clubDaysRemaining).toBe(0);
    expect(user.wasClubMember).toBe(true);
    user.setClubSubscription(true, 1, true);
    user.reset();
    expect(user.wasClubMember).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
});
