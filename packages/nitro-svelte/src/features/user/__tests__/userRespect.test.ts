import { beforeEach, expect, it, vi } from 'vitest';
import { RespectUserComposer } from '@nitrodevco/nitro-packets';
import { outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { user } from '../user.state.svelte';

const send = vi.hoisted(() => vi.fn());
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send } }));
beforeEach(() => {
    user.reset();
    user.setUserInfo({ ...user.info, userId: 100, respectLeft: 3 });
    send.mockClear();
});

it('uses the registered respect packet, spends the allowance, and prevents overspending', () => {
    expect(outgoingHeaderOf(RespectUserComposer)).toBe(3377);
    for (const id of [100, 0, -1, 1.5, 0x80000000])
        expect(user.giveRespect(id)).toBe(false);
    for (let remaining = 2; remaining >= 0; remaining--) {
        expect(user.giveRespect(200)).toBe(true);
        expect(send.mock.lastCall?.[0]).toBeInstanceOf(RespectUserComposer);
        expect(send.mock.lastCall?.[0].compose()).toEqual([200]);
        expect(user.info.respectLeft).toBe(remaining);
    }
    expect(user.giveRespect(200)).toBe(false);
    expect(send).toHaveBeenCalledTimes(3);
});
