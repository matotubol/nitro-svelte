import { beforeEach, expect, it, vi } from 'vitest';
import {
    IgnoredUsersMessage,
    IgnoreResultMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';
import { user } from '../user.state.svelte';
import { userHandler } from '../handlers/user.handler.svelte';
import { connectionScope } from '#base/runtime/session/scopes';

const send = vi.hoisted(() => vi.fn());
const handlers = vi.hoisted(() => new Map<unknown, (data: any) => void>());
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send } }));
vi.mock('#base/runtime/net/listen.svelte', () => ({
    listen: (packet: unknown, callback: (data: any) => void) =>
        handlers.set(packet, callback),
}));

beforeEach(() => {
    connectionScope.reset();
    send.mockClear();
    handlers.clear();
    userHandler();
});

it('sends account id for ignore and username for unignore', () => {
    user.ignoreUser(200);
    expect(send.mock.lastCall?.[0].compose()).toEqual([200]);
    user.unignoreUser('Peer');
    expect(send.mock.lastCall?.[0].compose()).toEqual(['Peer']);
    expect(user.ignoredUserIds).toEqual([]);
});

it('loads on login, refreshes acknowledgements, and replaces the authoritative list', () => {
    handlers.get(UserObjectMessage)!({ userInfo: { ...user.info, userId: 100 } });
    expect(send.mock.lastCall?.[0].constructor.name).toBe('GetIgnoredUsersComposer');
    handlers.get(IgnoredUsersMessage)!({ userIds: [200, 300] });
    expect(user.ignoredUserIds).toEqual([200, 300]);
    send.mockClear();
    handlers.get(IgnoreResultMessage)!({ result: 2, userId: 400 });
    expect(send).toHaveBeenCalledOnce();
    handlers.get(IgnoredUsersMessage)!({ userIds: [300, 400] });
    expect(user.ignoredUserIds).toEqual([300, 400]);
    connectionScope.reset();
    expect(user.ignoredUserIds).toEqual([]);
});
