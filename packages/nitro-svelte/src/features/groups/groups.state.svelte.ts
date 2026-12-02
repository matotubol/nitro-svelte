import {
    type GuildMember,
    type GuildInfo,
    type GuildBadgePart,
    GuildMemberSearchType,
    GuildMembershipStatus,
    type GuildType,
    type GuildRightsLevel,
    type IOutgoingPacket,
} from '@nitrodevco/nitro-api';
import {
    AddAdminRightsToMemberComposer,
    ApproveMembershipRequestComposer,
    RejectMembershipRequestComposer,
    RemoveAdminRightsFromMemberComposer,
    UnblockGroupMemberComposer,
    DeactivateGuildComposer,
    CreateGuildComposer,
    DeselectFavouriteHabboGroupComposer,
    GetGuildCreationInfoComposer,
    GetGuildEditInfoComposer,
    GetGuildEditorDataComposer,
    GetGuildMembersComposer,
    GetMemberGuildItemCountComposer,
    type GuildMemberFurniCountInHQMessageType,
    GetGuildMembershipsComposer,
    GetHabboGroupDetailsComposer,
    JoinHabboGroupComposer,
    KickMemberComposer,
    SelectFavouriteHabboGroupComposer,
    UpdateGuildBadgeComposer,
    UpdateGuildColorsComposer,
    UpdateGuildIdentityComposer,
    UpdateGuildSettingsComposer,
    type CreateGuildComposerType,
    type GuildCreationInfoMessageType,
    type GuildEditInfoMessageType,
    type GuildEditorDataMessageType,
    type GuildMembersMessageType,
    type HabboGroupDetailsMessageType,
} from '@nitrodevco/nitro-packets';
import {
    canJoinGroup,
    confirmsMembershipChange,
    memberActions,
    type MemberAction,
    type MembershipChange,
} from './groupMembership';
import { user, wallet } from '#base/features/user/api';
import { showNotification } from '#base/features/notifications/api';
import { TimerBag } from '#base/lib/TimerBag';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { guildDepartureId, finishGuildDeparture } from './guildDeparture';
import { createRequestId } from '#base/runtime/session/requestId';
import { windows } from '#base/runtime/windows/windows.state.svelte';

type GroupPage = 'details' | 'members' | 'create' | 'edit';
type Mutation =
    | { kind: 'create'; roomId: number }
    | {
          kind: 'membership';
          guildId: number;
          change: MembershipChange;
          notifyOnFailure?: boolean;
      }
    | { kind: 'edit' | 'roster' | 'deactivate'; guildId: number };

class GroupsState {
    furnitureCount = $state.raw<{
        guildId: number;
        playerId: number;
        count?: number;
    }>();
    requestFurnitureCount(guildId: number, playerId: number) {
        this.furnitureCount = { guildId, playerId };
        socket.send(new GetMemberGuildItemCountComposer({ guildId, playerId }));
    }
    receiveFurnitureCount(data: GuildMemberFurniCountInHQMessageType) {
        const requested = this.furnitureCount;
        if (
            requested &&
            requested.guildId === data.guildId &&
            requested.playerId === data.playerId
        )
            this.furnitureCount = { ...requested, count: data.furniCount };
    }
    private get departureScope() {
        return JSON.stringify([socket.serverUrl, user.userId]);
    }
    private departureId(
        guildId: number,
        action: 'kick' | 'block' | 'delete',
        target: number,
    ) {
        return guildDepartureId(this.departureScope, guildId, action, target);
    }
    receivedMemberships(data: { guilds: GuildInfo[]; requestId?: string }) {
        this.memberships = data.guilds;
        if (data.requestId) finishGuildDeparture(this.departureScope, data.requestId);
    }
    memberships = $state.raw<readonly GuildInfo[]>([]);
    refreshMemberships(guildId?: number) {
        socket.send(new GetGuildMembershipsComposer());
        if (guildId)
            socket.send(
                new GetHabboGroupDetailsComposer({ guildId, openDetails: false }),
            );
    }

    page = $state<GroupPage>('details');
    guildId = $state(0);
    private returnToGroup = false;
    detail = $state.raw<HabboGroupDetailsMessageType>();
    creation = $state.raw<GuildCreationInfoMessageType>();
    editor = $state.raw<GuildEditorDataMessageType>();
    edit = $state.raw<GuildEditInfoMessageType>();
    roster = $state.raw<GuildMembersMessageType>();
    memberSearch = $state.raw({
        nameFilter: '',
        searchType: GuildMemberSearchType.All,
        pageIndex: 0,
    });
    loading = $state(false);
    loadFailed = $state(false);
    pending = $state.raw<Mutation>();
    actionError = $state('');
    private readonly reads = new TimerBag();
    private readonly writes = new TimerBag();
    private lastPurchase?: { request: string; operationId: string };

    private startLoad(page: GroupPage) {
        this.page = page;
        this.loadFailed = false;
        this.loading = true;
        this.actionError = '';
        this.reads.disposeAll();
        this.reads.timeout(() => {
            this.loading = false;
            this.loadFailed = true;
        }, 10000);
    }

    private loaded() {
        this.reads.disposeAll();
        this.loading = false;
        this.loadFailed = false;
    }

    openDetail(guildId: number) {
        if (!Number.isSafeInteger(guildId) || guildId <= 0) return;
        this.returnToGroup = false;
        this.startLoad('details');
        this.guildId = guildId;
        this.detail = undefined;
        this.requestEditor();
        this.requestDetail();
    }

    private requestDetail() {
        socket.send(
            new GetHabboGroupDetailsComposer({
                guildId: this.guildId,
                openDetails: false,
            }),
        );
    }

    openCreation() {
        this.returnToGroup = false;
        this.startLoad('create');
        this.guildId = 0;
        this.creation = undefined;
        this.requestEditor();
        socket.send(new GetGuildCreationInfoComposer({}));
    }

    openSettings(group = this.detail, fromDetails = false) {
        if (!group?.isOwner) return;
        this.detail = group;
        this.guildId = group.guildId;
        this.returnToGroup = fromDetails;
        this.startLoad('edit');
        this.edit = undefined;
        this.requestEditor();
        socket.send(new GetGuildEditInfoComposer({ guildId: this.guildId }));
    }

    openGroupMembers(
        group: HabboGroupDetailsMessageType,
        searchType: GuildMemberSearchType,
        fromDetails: boolean,
    ) {
        this.detail = group;
        this.guildId = group.guildId;
        this.returnToGroup = fromDetails;
        this.openMembers('', searchType);
        windows.show('groups');
    }

    closeWindow() {
        if (this.returnToGroup && (this.page === 'members' || this.page === 'edit'))
            this.openDetail(this.guildId);
        else windows.hide('groups');
    }

    openMembers(
        nameFilter = '',
        searchType: GuildMemberSearchType = GuildMemberSearchType.All,
        pageIndex = 0,
    ) {
        if (this.page !== 'members' || this.roster?.guildId !== this.guildId)
            this.roster = undefined;
        this.startLoad('members');
        this.memberSearch = { nameFilter, searchType, pageIndex };
        socket.send(
            new GetGuildMembersComposer({
                guildId: this.guildId,
                ...this.memberSearch,
            }),
        );
    }

    retry() {
        switch (this.page) {
            case 'details':
                return this.openDetail(this.guildId);
            case 'create':
                return this.openCreation();
            case 'edit':
                return this.openSettings(this.detail, this.returnToGroup);
            case 'members': {
                const { nameFilter, searchType, pageIndex } = this.memberSearch;
                return this.openMembers(nameFilter, searchType, pageIndex);
            }
        }
    }

    private awaitingEditor?: ReturnType<
        typeof Promise.withResolvers<GuildEditorDataMessageType | undefined>
    >;
    private readonly badgeReads = new TimerBag();
    async badgeEditor(): Promise<GuildEditorDataMessageType | undefined> {
        if (this.editor) return this.editor;
        if (!this.awaitingEditor) {
            this.awaitingEditor = Promise.withResolvers<
                GuildEditorDataMessageType | undefined
            >();
            this.badgeReads.timeout(() => this.finishBadgeRead(), 10_000);
            this.requestEditor();
        }
        return await this.awaitingEditor.promise;
    }
    private finishBadgeRead(editor?: GuildEditorDataMessageType) {
        this.badgeReads.disposeAll();
        this.awaitingEditor?.resolve(editor);
        this.awaitingEditor = undefined;
    }

    private editorRequestedAt = -Infinity;
    requestEditor() {
        if (
            this.editor ||
            !socket.isAuthenticated ||
            Date.now() - this.editorRequestedAt < 10000
        )
            return;
        this.editorRequestedAt = Date.now();
        socket.send(new GetGuildEditorDataComposer({}));
    }

    receiveDetail(data: HabboGroupDetailsMessageType) {
        if (data.openDetails && !this.pending) {
            this.page = 'details';
            this.guildId = data.guildId;
            this.requestEditor();
            windows.show('groups');
        }
        if (
            this.pending?.kind === 'membership' &&
            this.pending.guildId === data.guildId &&
            confirmsMembershipChange(data, this.pending.change)
        )
            this.finishMutation();
        if (this.pending?.kind === 'roster' && this.pending.guildId === data.guildId)
            this.rosterChanged(data.guildId);
        if (data.guildId !== this.guildId) return;
        this.detail = data;
        if (this.page === 'details') this.loaded();
    }

    receiveEditor(data: GuildEditorDataMessageType) {
        this.editor = data;
        this.finishBadgeRead(data);
        this.editorLoaded();
    }

    receiveCreation(data: GuildCreationInfoMessageType) {
        if (this.page !== 'create') return;
        this.creation = data;
        this.editorLoaded();
    }

    receiveEdit(data: GuildEditInfoMessageType) {
        if (this.pending?.kind === 'edit' && this.pending.guildId === data.guildId)
            this.finishMutation();
        if (this.page !== 'edit' || this.guildId !== data.guildId) return;
        this.edit = data;
        this.editorLoaded();
    }

    private editorLoaded() {
        if (
            this.editor &&
            ((this.page === 'create' && this.creation) ||
                (this.page === 'edit' && this.edit))
        )
            this.loaded();
    }

    receiveMembers(data: GuildMembersMessageType) {
        const query = this.memberSearch;
        if (
            this.page !== 'members' ||
            data.guildId !== this.guildId ||
            data.nameFilter !== query.nameFilter ||
            data.searchType !== query.searchType ||
            data.pageSize <= 0 ||
            data.pageIndex !==
                Math.min(
                    query.pageIndex,
                    Math.floor(Math.max(data.totalEntries - 1, 0) / data.pageSize),
                )
        )
            return;
        this.memberSearch = { ...query, pageIndex: data.pageIndex };
        this.roster = data;
        this.loaded();
    }

    rosterChanged(guildId: number) {
        if (this.pending?.kind === 'roster' && this.pending.guildId === guildId)
            this.finishMutation();
        if (guildId !== this.guildId || !windows.isVisible('groups')) return;
        if (this.page === 'members') {
            const { nameFilter, searchType, pageIndex } = this.memberSearch;
            this.openMembers(nameFilter, searchType, pageIndex);
        } else if (this.page === 'details') this.requestDetail();
    }

    private submit(kind: Mutation, packet: IOutgoingPacket<object>) {
        if (this.pending || !socket.isAuthenticated) return;
        this.pending = kind;
        this.actionError = '';
        this.writes.timeout(() => {
            this.decline(
                kind,
                i18n.t(
                    'group.action.timeout',
                    'The hotel has not confirmed this change. Refresh to check its status.',
                ),
            );
        }, 10000);
        socket.send(packet);
    }

    private finishMutation() {
        this.pending = undefined;
        this.writes.disposeAll();
        this.actionError = '';
    }

    private decline(pending: Mutation, message: string) {
        this.finishMutation();
        this.actionError = message;
        if (
            pending.kind === 'membership' &&
            (pending.notifyOnFailure || !windows.isVisible('groups'))
        )
            showNotification({ message });
    }

    fail(kind: 'edit' | 'join' | 'membermgmt', reason: number, guildId?: number) {
        const pending = this.pending;
        if (
            !pending ||
            (guildId !== undefined &&
                'guildId' in pending &&
                pending.guildId !== guildId)
        )
            return;
        if (kind === 'edit' && pending.kind !== 'edit' && pending.kind !== 'create')
            return;
        if (
            kind === 'join' &&
            pending.kind !== 'membership' &&
            pending.kind !== 'roster'
        )
            return;
        if (
            kind === 'membermgmt' &&
            pending.kind !== 'membership' &&
            pending.kind !== 'roster'
        )
            return;
        const clubRequired =
            (kind === 'edit' && reason === 2) || (kind === 'join' && reason === 4);
        const key = kind === 'join' ? 'group.joinfail.' : 'group.' + kind + '.fail.';
        this.decline(
            pending,
            clubRequired
                ? i18n.t(
                      'group.create.confirm.viprequired',
                      'Habbo Club membership required.',
                  )
                : i18n.t(key + reason, 'The hotel declined this change.'),
        );
        if (pending.kind === 'create') this.lastPurchase = undefined;
    }

    purchase(draft: Omit<CreateGuildComposerType, 'operationId' | 'quotedCost'>) {
        const terms = this.creation;
        if (
            this.page !== 'create' ||
            !terms ||
            !this.editor ||
            this.pending ||
            !draft.name.trim() ||
            !terms.ownedRooms.some(room => room.roomId === draft.roomId) ||
            !draft.badgeParts.length ||
            terms.needsClub
        )
            return;
        const request = JSON.stringify([
            draft.name,
            draft.description,
            draft.roomId,
            draft.primaryColorId,
            draft.secondaryColorId,
            draft.badgeParts,
            terms.costInCredits,
        ]);
        if (this.lastPurchase?.request !== request)
            this.lastPurchase = { request, operationId: createRequestId() };
        this.submit(
            { kind: 'create', roomId: draft.roomId },
            new CreateGuildComposer({
                ...draft,
                ...(terms.needsClub === undefined
                    ? {}
                    : {
                          operationId: this.lastPurchase.operationId,
                          quotedCost: terms.costInCredits,
                      }),
            }),
        );
    }

    created(roomId: number, guildId: number) {
        if (this.pending?.kind === 'create' && this.pending.roomId !== roomId) return;
        if (this.pending?.kind === 'create') this.finishMutation();
        this.lastPurchase = undefined;
        wallet.refresh();
        if (this.page === 'create' && windows.isVisible('groups'))
            this.openDetail(guildId);
    }

    saveIdentity(name: string, description: string) {
        if (!name.trim() || !this.canEdit) return;
        this.submit(
            { kind: 'edit', guildId: this.guildId },
            new UpdateGuildIdentityComposer({
                guildId: this.guildId,
                name,
                description,
            }),
        );
    }
    saveSettings(guildType: GuildType, rightsLevel: GuildRightsLevel) {
        if (this.canEdit)
            this.submit(
                { kind: 'edit', guildId: this.guildId },
                new UpdateGuildSettingsComposer({
                    guildId: this.guildId,
                    guildType,
                    rightsLevel,
                }),
            );
    }
    saveColors(primaryColorId: number, secondaryColorId: number) {
        if (this.canEdit)
            this.submit(
                { kind: 'edit', guildId: this.guildId },
                new UpdateGuildColorsComposer({
                    guildId: this.guildId,
                    primaryColorId,
                    secondaryColorId,
                }),
            );
    }
    saveBadge(badgeParts: GuildBadgePart[]) {
        if (this.canEdit && badgeParts.length)
            this.submit(
                { kind: 'edit', guildId: this.guildId },
                new UpdateGuildBadgeComposer({ guildId: this.guildId, badgeParts }),
            );
    }
    get canEdit() {
        return (
            this.edit?.guildId === this.guildId &&
            this.edit.isOwner &&
            !this.edit.locked
        );
    }

    changeMembership(group: HabboGroupDetailsMessageType, notify = false) {
        if (this.pending || !socket.isAuthenticated) return;
        const guildId = group.guildId;
        if (
            group.status === GuildMembershipStatus.Member &&
            !group.isOwner &&
            group.isGuild
        )
            this.submit(
                {
                    kind: 'membership',
                    guildId,
                    change: 'leave',
                    notifyOnFailure: notify,
                },
                new KickMemberComposer({
                    guildId,
                    playerId: user.userId,
                    block: false,
                    requestId: this.departureId(guildId, 'kick', user.userId),
                }),
            );
        else this.join(group, notify);
    }

    join(group: HabboGroupDetailsMessageType, notifyOnFailure = false) {
        if (!canJoinGroup(group)) return;
        this.requestJoin(group.guildId, notifyOnFailure);
    }
    requestJoin(guildId: number, notifyOnFailure: boolean) {
        if (!Number.isSafeInteger(guildId) || guildId <= 0) return;
        this.submit(
            { kind: 'membership', guildId, change: 'join', notifyOnFailure },
            new JoinHabboGroupComposer({ guildId }),
        );
    }
    toggleFavourite(group: GuildInfo) {
        const guildId = group.groupId;
        const favourite = !group.favourite;
        this.submit(
            {
                kind: 'membership',
                guildId,
                change: favourite ? 'favourite' : 'unfavourite',
            },
            favourite
                ? new SelectFavouriteHabboGroupComposer({ guildId })
                : new DeselectFavouriteHabboGroupComposer({ guildId }),
        );
    }

    manage(member: GuildMember, action: MemberAction) {
        if (
            this.pending ||
            !socket.isAuthenticated ||
            !this.roster ||
            !memberActions(
                member,
                user.userId,
                this.roster.allowedToManage,
                !!this.detail?.isOwner,
            ).includes(action)
        )
            return;
        this.submit(
            { kind: 'roster', guildId: this.guildId },
            memberCommand(
                action,
                this.guildId,
                member.playerId,
                action === 'kick' || action === 'block'
                    ? this.departureId(this.guildId, action, member.playerId)
                    : undefined,
            ),
        );
    }

    deactivate(group = this.detail) {
        if (!this.pending && socket.isAuthenticated && group?.isOwner && group.isGuild)
            this.submit(
                { kind: 'deactivate', guildId: group.guildId },
                new DeactivateGuildComposer({
                    guildId: group.guildId,
                    requestId: this.departureId(group.guildId, 'delete', 0),
                }),
            );
    }

    deactivated(guildId: number) {
        if (
            this.pending &&
            'guildId' in this.pending &&
            this.pending.guildId === guildId
        )
            this.finishMutation();
        if (this.guildId !== guildId) return;
        this.detail = undefined;
        this.roster = undefined;
        this.edit = undefined;
        this.guildId = 0;
        windows.hide('groups');
    }

    refused(guildId: number, message: string) {
        if (guildId === 0 && this.pending?.kind === 'create') {
            this.finishMutation();
            this.lastPurchase = undefined;
            this.actionError = message;
            return;
        }
        if (
            !this.pending ||
            !('guildId' in this.pending) ||
            this.pending.guildId !== guildId
        )
            return;
        this.decline(this.pending, message);
    }

    insufficientCredits() {
        if (this.pending?.kind !== 'create') return;
        this.finishMutation();
        this.lastPurchase = undefined;
        this.actionError = i18n.t(
            'group.create.insufficient.credits',
            'You do not have enough credits.',
        );
        wallet.refresh();
    }

    reset() {
        this.memberships = [];
        this.furnitureCount = undefined;
        this.loaded();
        this.finishMutation();
        this.lastPurchase = undefined;
        this.guildId = 0;
        this.page = 'details';
        this.returnToGroup = false;
        this.creation = undefined;
        this.edit = undefined;
        this.editor = undefined;
        this.finishBadgeRead();
        this.editorRequestedAt = -Infinity;
        this.detail = undefined;
        this.roster = undefined;
        this.memberSearch = {
            nameFilter: '',
            searchType: GuildMemberSearchType.All,
            pageIndex: 0,
        };
    }
}

function memberCommand(
    action: MemberAction,
    guildId: number,
    playerId: number,
    requestId?: string,
) {
    const target = { guildId, playerId };
    switch (action) {
        case 'approve':
            return new ApproveMembershipRequestComposer(target);
        case 'reject':
            return new RejectMembershipRequestComposer(target);
        case 'promote':
            return new AddAdminRightsToMemberComposer(target);
        case 'demote':
            return new RemoveAdminRightsFromMemberComposer(target);
        case 'kick':
        case 'block':
            return new KickMemberComposer({
                ...target,
                block: action === 'block',
                requestId,
            });
        case 'unblock':
            return new UnblockGroupMemberComposer(target);
    }
}

export const groups = new GroupsState();
