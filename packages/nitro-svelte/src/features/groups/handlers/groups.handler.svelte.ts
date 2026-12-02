import {
    GetGuestRoomResultMessage,
    GroupDetailsChangedMessage,
    GroupMembershipRequestedMessage,
    GuildCreatedMessage,
    GuildCreationInfoMessage,
    GuildEditFailedMessage,
    GuildEditInfoMessage,
    GuildEditorDataMessage,
    GuildMemberMgmtFailedMessage,
    GuildMembersMessage,
    GuildMemberFurniCountInHQMessage,
    GuildMembershipsMessage,
    GuildMembershipRejectedMessage,
    GuildMembershipUpdatedMessage,
    HabboGroupDetailsMessage,
    HabboGroupDeactivatedMessage,
    NotificationDialogMessage,
    NotEnoughBalanceMessage,
    HabboGroupJoinFailedMessage,
} from '@nitrodevco/nitro-packets';
import { setGroupBadgeSource } from '#base/runtime/stage/groupBadgeSource';
import { createGroupBadgeSource } from '../groupBadgeCanvas';
import { listen } from '#base/runtime/net/listen.svelte';
import { config } from '#base/runtime/config/config.state.svelte';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { groups } from '../groups.state.svelte';
import { groupRoom } from '../groupRoom.state.svelte';

export function groupsHandler() {
    $effect(() => {
        const releaseSource = setGroupBadgeSource(createGroupBadgeSource());
        const unsubscribe = connectionScope.onReset(() => groups.reset());
        const releaseRoom = roomScope.onReset(() => groupRoom.reset());
        return () => {
            releaseSource();
            unsubscribe();
            releaseRoom();
            groups.reset();
            groupRoom.reset();
        };
    });
    listen(GetGuestRoomResultMessage, data => {
        if (data.enterRoom && config.values['groupRoomInfo.enabled'] !== false)
            groupRoom.describe(data.roomInfo.roomId, data.roomInfo.groupId);
    });
    listen(HabboGroupDeactivatedMessage, data => {
        groupRoom.deactivated(data.guildId);
        groups.deactivated(data.guildId);
    });
    listen(NotEnoughBalanceMessage, data => {
        if (data.notEnoughCredits) groups.insufficientCredits();
    });
    listen(NotificationDialogMessage, data => {
        if (data.type === 'guild.error')
            groups.refused(Number(data.parameters.groupId), data.parameters.message);
    });
    listen(HabboGroupDetailsMessage, data => {
        groupRoom.receive(data);
        groups.receiveDetail(data);
    });
    listen(GuildMembershipsMessage, data => groups.receivedMemberships(data));
    listen(GuildMemberFurniCountInHQMessage, data =>
        groups.receiveFurnitureCount(data),
    );
    listen(GuildMembersMessage, data => groups.receiveMembers(data));
    listen(GuildCreationInfoMessage, data => groups.receiveCreation(data));
    listen(GuildEditorDataMessage, data => groups.receiveEditor(data));
    listen(GuildEditInfoMessage, data => groups.receiveEdit(data));
    listen(GuildCreatedMessage, data => groups.created(data.roomId, data.guildId));
    listen(GroupDetailsChangedMessage, data => {
        groupRoom.refresh(data.guildId);
        groups.rosterChanged(data.guildId);
    });
    listen(GroupMembershipRequestedMessage, data => groups.rosterChanged(data.guildId));
    listen(GuildMembershipRejectedMessage, data => groups.rosterChanged(data.guildId));
    listen(GuildMembershipUpdatedMessage, data => groups.rosterChanged(data.guildId));
    listen(GuildEditFailedMessage, data => groups.fail('edit', data.reason));
    listen(HabboGroupJoinFailedMessage, data => groups.fail('join', data.reason));
    listen(GuildMemberMgmtFailedMessage, data =>
        groups.fail('membermgmt', data.reason, data.guildId),
    );
}
