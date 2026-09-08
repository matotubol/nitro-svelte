import { expect, it } from 'vitest';
import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import {
    BannedUsersFromRoomEventMessage,
    UserUnbannedFromRoomEventMessage,
    UnbanUserFromRoomComposer,
} from '@nitrodevco/nitro-packets';
function wrapper(values: (string | number)[]): IMessageDataWrapper {
    return {
        readInt: () => values.shift() as number,
        readString: () => values.shift() as string,
    } as IMessageDataWrapper;
}
it('decodes room-scoped ban lists in the AS3 wire order', () => {
    expect(
        new BannedUsersFromRoomEventMessage().parse(
            wrapper([42, 2, 7, 'Frank', 8, 'Alice']),
        ),
    ).toEqual({
        roomId: 42,
        bannedUsers: [
            { userId: 7, userName: 'Frank' },
            { userId: 8, userName: 'Alice' },
        ],
    });
    expect(new BannedUsersFromRoomEventMessage().parse(wrapper([42, 0]))).toEqual({
        roomId: 42,
        bannedUsers: [],
    });
});
it('keeps unban request and acknowledgement field orders distinct', () => {
    expect(new UnbanUserFromRoomComposer({ userId: 7, roomId: 42 }).compose()).toEqual([
        7, 42,
    ]);
    expect(new UserUnbannedFromRoomEventMessage().parse(wrapper([42, 7]))).toEqual({
        roomId: 42,
        userId: 7,
    });
});
