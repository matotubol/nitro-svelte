import { afterEach, expect, it, vi } from 'vitest';
import { RoomObjectCategoryEnum, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import { GetGuildFurniContextMenuInfoComposer } from '@nitrodevco/nitro-packets';
import { room } from '../room.state.svelte';
import { roomGuildFurniture } from '../roomGuildFurniture.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import * as forumApi from '#base/features/forums/api';
import { FakeBuildStage } from '../policy/__tests__/buildStageDouble';
const data = {
    objectId: 7,
    guildId: 11,
    guildName: 'Readers',
    guildHomeRoomId: 9,
    userIsMember: true,
    guildHasReadableForum: true,
};
function setup() {
    const stage = new FakeBuildStage();
    const item = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'guild_forum', {
        [RoomObjectVariableEnum.FurnitureGuildCustomizedGuildId]: 11,
        [RoomObjectVariableEnum.FurnitureInternalLink]: 'groupforum/11',
    });
    Object.assign(item, { instanceId: 432 });
    room.stage = stage.asStage();
    return vi.spyOn(socket, 'send').mockImplementation(() => undefined);
}
afterEach(() => {
    roomGuildFurniture.close();
    room.stage = undefined;
    vi.restoreAllMocks();
});
it('opens the selected terminal only after the server confirms the guild is readable', () => {
    const send = setup();
    const open = vi
        .spyOn(forumApi, 'openGroupForum')
        .mockImplementation(() => undefined);
    roomGuildFurniture.inspect(7);
    roomGuildFurniture.inspect(7, true);
    expect(send.mock.calls).toHaveLength(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetGuildFurniContextMenuInfoComposer);
    expect(send.mock.calls[0][0].compose()).toEqual([7, 11]);
    roomGuildFurniture.receive({ ...data, guildId: 33 });
    expect(open).not.toHaveBeenCalled();
    roomGuildFurniture.receive(data);
    expect(open).toHaveBeenCalledExactlyOnceWith(11);
    roomGuildFurniture.receive(data);
    expect(open).toHaveBeenCalledTimes(1);
});
it('drops menu replies after removal and does not open an unreadable forum', () => {
    setup();
    const open = vi
        .spyOn(forumApi, 'openGroupForum')
        .mockImplementation(() => undefined);
    roomGuildFurniture.inspect(7, true);
    roomGuildFurniture.receive({ ...data, guildHasReadableForum: false });
    expect(roomGuildFurniture.menu?.guildName).toBe('Readers');
    roomGuildFurniture.act('forum');
    expect(open).not.toHaveBeenCalled();
    roomGuildFurniture.inspect(7);
    roomGuildFurniture.close(7);
    roomGuildFurniture.receive(data);
    expect(roomGuildFurniture.menu).toBeUndefined();
});
