import {
    CreateGuildComposer,
    type GuildCreationInfoMessageType,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { wallet } from '#base/features/user/api';
import { socket } from '#base/runtime/net/socket.svelte';
import { groups } from '../groups.state.svelte';

const draft = {
    roomId: 77,
    name: 'Readers',
    description: '',
    primaryColorId: 1,
    secondaryColorId: 2,
    badgeParts: [{ partId: 9, colorId: 2, position: 4 }],
};
function terms(
    costInCredits: number,
    needsClub: boolean,
): GuildCreationInfoMessageType {
    return {
        costInCredits,
        needsClub,
        ownedRooms: [{ roomId: 77, name: 'Library', hasControllers: false }],
        badgeParts: draft.badgeParts,
    };
}
beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(socket, 'send').mockImplementation(() => {});
    socket.phase = 'ready';
    wallet.setCredits(0);
    groups.openCreation();
    groups.receiveEditor({
        baseParts: [],
        symbolParts: [],
        badgeColors: [],
        primaryColors: [],
        secondaryColors: [],
    });
});
afterEach(() => {
    groups.reset();
    socket.phase = 'idle';
    vi.useRealTimers();
    vi.restoreAllMocks();
});
function purchases(): CreateGuildComposer[] {
    return vi
        .mocked(socket.send)
        .mock.calls.flat()
        .filter(packet => packet instanceof CreateGuildComposer);
}

it('submits the zero quote with an empty purse and reuses the purchase ID after a lost reply', () => {
    groups.receiveCreation(terms(0, false));
    groups.purchase(draft);
    groups.purchase(draft);
    expect(purchases()).toHaveLength(1);
    const first = purchases()[0].compose();
    expect(first.at(-1)).toBe(0);
    expect(first.at(-2)).toEqual(expect.any(String));
    vi.advanceTimersByTime(10000);
    groups.purchase(draft);
    expect(purchases().at(-1)?.compose()).toEqual(first);
});

it('keeps club eligibility separate from the zero price', () => {
    groups.receiveCreation(terms(0, true));
    groups.purchase(draft);
    expect(purchases()).toHaveLength(0);
});

it('requires fresh consent when the server refuses a stale price and never treats a local balance as the charge', () => {
    groups.receiveCreation(terms(0, false));
    groups.purchase(draft);
    const first = purchases()[0].compose();
    groups.refused(0, 'Review the new price.');
    groups.receiveCreation(terms(10, false));
    expect(groups.actionError).toBe('Review the new price.');
    expect(purchases()).toHaveLength(1);
    groups.purchase(draft);
    const second = purchases()[1].compose();
    expect(second.at(-2)).not.toBe(first.at(-2));
    expect(second.at(-1)).toBe(10);
    groups.insufficientCredits();
    expect(groups.pending).toBeUndefined();
    expect(groups.actionError).toContain('credits');
});
