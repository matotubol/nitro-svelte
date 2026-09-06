import { expect, it } from 'vitest';
import { friendBarEntries } from '../friendBarEntries';

it('fills up to three slots and lets online friends replace placeholders', () => {
    expect(friendBarEntries(7, 0).placeholders).toBe(3);
    expect(friendBarEntries(7, 1)).toMatchObject({ count: 1, placeholders: 2 });
    expect(friendBarEntries(7, 2)).toMatchObject({ count: 2, placeholders: 1 });
    expect(friendBarEntries(7, 4)).toMatchObject({ count: 4, placeholders: 1 });
    expect(friendBarEntries(2, 0).placeholders).toBe(2);
    expect(friendBarEntries(0, 0).placeholders).toBe(0);
});

it('pages overflow and clamps stale pages after removal or resize', () => {
    const first = friendBarEntries(3, 8);
    expect(first).toMatchObject({
        slots: 3,
        count: 3,
        placeholders: 0,
        next: true,
        previous: false,
    });
    expect(friendBarEntries(3, 8, 6)).toMatchObject({
        start: 6,
        count: 2,
        placeholders: 1,
        next: false,
        previous: true,
    });
    expect(friendBarEntries(3, 1, 6)).toMatchObject({
        start: 0,
        count: 1,
        placeholders: 2,
    });
});
