import { SvelteMap } from 'svelte/reactivity';
import { TimerBag } from '#base/lib/TimerBag';
import type { AvatarGenderType } from '@nitrodevco/nitro-api';
import {
    AcceptFriendComposer,
    FindNewFriendsComposer,
    FollowFriendComposer,
    DeclineFriendComposer,
    GetFriendRequestsComposer,
    GetExtendedProfileComposer,
    type ExtendedProfileMessageType,
    MessengerInitComposer,
    RequestFriendComposer,
    SetRelationshipStatusComposer,
} from '@nitrodevco/nitro-packets';
import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';
import { isPlayerBlocked, user } from '#base/features/user/api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

export type FriendRequest = {
    readonly playerId: number;
    readonly name: string;
    readonly figure: string;
};
export type FriendSummary = {
    readonly playerId: number;
    readonly name: string;
    readonly figure: string;
    readonly gender: AvatarGenderType;
    readonly isOnline: boolean;
    readonly canFollow: boolean;
    readonly motto: string;
};
export type FriendshipStatus =
    'loading' | 'available' | 'sending' | 'pending' | 'incoming' | 'friends';

export class FriendsState {
    summaries: Readonly<Partial<Record<number, FriendSummary>>> = $state.raw({});
    private summaryUpdatesDuringLoad: Record<number, boolean> = {};
    findResult: boolean | null = $state(null);
    followError = $state(false);
    private onlineOrder: readonly number[] = $state.raw([]);
    // The supplied AS3 sortByName is a no-op. Presence transitions prepend;
    // existing online entries keep their position and new friendships append.
    onlineFriends = $derived(
        this.onlineOrder
            .map(id => this.summaries[id])
            .filter(
                (friend): friend is FriendSummary =>
                    !!friend &&
                    friend.isOnline &&
                    this.friendIds.includes(friend.playerId),
            ),
    );

    findNewFriends(): void {
        this.findResult = null;
        socket.send(new FindNewFriendsComposer({}));
    }

    receiveFindResult(success: boolean): void {
        this.findResult = success;
    }

    follow(playerId: number): boolean {
        const friend = this.summaries[playerId];
        if (
            !this.friendIds.includes(playerId) ||
            !friend?.isOnline ||
            !friend.canFollow
        )
            return false;
        this.followError = false;
        socket.send(new FollowFriendComposer({ playerId }));
        return true;
    }

    receiveFollowFailure(): void {
        this.followError = true;
    }

    dismissBarNotice(): void {
        this.findResult = null;
        this.followError = false;
    }

    friendIds: readonly number[] = $state.raw([]);
    relationships: Readonly<Record<number, number>> = $state.raw({});
    private relationshipUpdatesDuringLoad: Record<number, boolean> = {};
    requests: readonly FriendRequest[] = $state.raw([]);
    pendingIds: readonly number[] = $state.raw([]);
    private observedProfiles: readonly number[] = $state.raw([]);
    hasProfileStatus(id: number) {
        return this.observedProfiles.includes(id) || this.pendingIds.includes(id);
    }
    private readonly sends = new SvelteMap<
        number,
        {
            timer: ReturnType<typeof setTimeout>;
            phase: 'sending' | 'acknowledged' | 'checking';
        }
    >();
    private readonly timers = new TimerBag();
    private friendLimit = $state<number>();
    sentNotices: readonly string[] = $state.raw([]);

    setFriendLimit(limit: number) {
        this.friendLimit = limit;
    }

    dismissRequestNotice() {
        if (this.error) this.error = '';
        else this.sentNotices = this.sentNotices.slice(1);
    }

    needsRequestRefresh(playerId: number): boolean {
        const sending = this.sends.get(playerId);
        if (sending) this.sends.set(playerId, { ...sending, phase: 'acknowledged' });
        return !!sending || this.pendingIds.includes(playerId);
    }

    receiveProfile({
        userId,
        userName,
        isFriend,
        isFriendRequestSent,
    }: Pick<
        ExtendedProfileMessageType,
        'userId' | 'userName' | 'isFriend' | 'isFriendRequestSent'
    >) {
        this.observedProfiles = [
            ...this.observedProfiles.filter(id => id !== userId).slice(-63),
            userId,
        ];
        const sending = this.sends.get(userId);
        // A profile read issued before RequestFriend can arrive while the send is in flight.
        if (sending?.phase === 'sending' && !isFriend) return;
        if (sending) {
            this.finishSend(userId);
            if (sending.phase === 'acknowledged' && isFriendRequestSent && !isFriend)
                this.sentNotices = [...this.sentNotices, userName];
        }
        const sent =
            isFriendRequestSent && !isFriend && !this.friendIds.includes(userId);
        if (sent !== this.pendingIds.includes(userId))
            this.pendingIds = sent
                ? [...this.pendingIds, userId]
                : this.pendingIds.filter(id => id !== userId);
    }

    private finishSend(id: number) {
        const sending = this.sends.get(id);
        if (!sending) return;
        this.timers.clearTimeout(sending.timer);
        this.sends.delete(id);
    }
    acceptingIds: readonly number[] = $state.raw([]);
    error = $state('');
    private friendsReady = $state(false);
    private requestsReady = $state(false);
    readonly friendCount = $derived(
        this.friendsReady ? this.friendIds.length : undefined,
    );
    private initialized = false;
    private fragments: Record<number, readonly number[]> = {};
    private updatesDuringLoad: Record<number, boolean> = {};

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    initialize(): void {
        if (this.initialized) return;
        this.initialized = true;
        socket.send(new MessengerInitComposer({}));
        socket.send(new GetFriendRequestsComposer({}));
    }

    status(playerId: number): FriendshipStatus {
        if (this.friendIds.includes(playerId)) return 'friends';
        if (this.requests.some(request => request.playerId === playerId))
            return 'incoming';
        if (this.sends.has(playerId)) return 'sending';
        if (this.pendingIds.includes(playerId)) return 'pending';
        return this.friendsReady && this.requestsReady ? 'available' : 'loading';
    }

    canRequest(playerId: number): boolean {
        return (
            Number.isInteger(playerId) &&
            playerId > 0 &&
            playerId <= 0x7fffffff &&
            playerId !== user.userId &&
            this.status(playerId) === 'available' &&
            (this.friendLimit === undefined ||
                this.friendIds.length < this.friendLimit) &&
            !isPlayerBlocked(playerId) &&
            !user.ignoredUserIds.includes(playerId)
        );
    }

    request(playerId: number): boolean {
        if (!this.canRequest(playerId)) return false;
        this.error = '';
        const timer = this.timers.timeout(() => {
            this.sends.delete(playerId);
            socket.send(new GetExtendedProfileComposer({ userId: playerId }));
        }, 10000);
        this.sends.set(playerId, { timer, phase: 'sending' });
        socket.send(new RequestFriendComposer({ playerId }));
        return true;
    }

    setRelationship(playerId: number, relationshipType: number): boolean {
        if (
            this.status(playerId) !== 'friends' ||
            !Number.isInteger(relationshipType) ||
            relationshipType < 0 ||
            relationshipType > 3
        )
            return false;
        socket.send(new SetRelationshipStatusComposer({ playerId, relationshipType }));
        return true;
    }

    receiveRequests(requests: readonly FriendRequest[], replace = false): void {
        const next = replace ? [] : [...this.requests];
        for (const request of requests) {
            if (
                request.playerId <= 0 ||
                request.playerId === user.userId ||
                this.friendIds.includes(request.playerId)
            )
                continue;
            const index = next.findIndex(item => item.playerId === request.playerId);
            const previous =
                index >= 0
                    ? next[index]
                    : this.requests.find(item => item.playerId === request.playerId);
            const entry =
                previous?.name === request.name && previous.figure === request.figure
                    ? previous
                    : { ...request };
            if (index >= 0) next[index] = entry;
            else next.push(entry);
        }
        this.requests = next;
        if (replace) this.requestsReady = true;
    }

    receiveFragment(
        total: number,
        index: number,
        ids: readonly number[],
        relationships: Readonly<Record<number, number>> = {},
        summaries: readonly FriendSummary[] = [],
    ): void {
        if (
            !Number.isInteger(total) ||
            total < 1 ||
            !Number.isInteger(index) ||
            index < 0 ||
            index >= total
        )
            return;
        const nextSummaries = { ...this.summaries };
        for (const summary of summaries) {
            if (!this.summaryUpdatesDuringLoad[summary.playerId])
                nextSummaries[summary.playerId] = { ...summary };
        }
        this.summaries = nextSummaries;
        this.relationships = {
            ...this.relationships,
            ...Object.fromEntries(
                Object.entries(relationships).filter(
                    ([id]) => !this.relationshipUpdatesDuringLoad[Number(id)],
                ),
            ),
        };
        this.fragments[index] = [...ids];
        if (Object.keys(this.fragments).length !== total) return;
        const members: Record<number, boolean> = {};
        for (const id of Object.values(this.fragments).flat()) members[id] = true;
        for (const [id, present] of Object.entries(this.updatesDuringLoad)) {
            members[Number(id)] = present;
        }
        this.friendIds = Object.keys(members)
            .map(Number)
            .filter(id => members[id]);
        const snapshotOrder = Object.values(this.fragments).flat();
        this.onlineOrder = [
            ...this.onlineOrder,
            ...snapshotOrder.filter(id => !this.onlineOrder.includes(id)),
        ].filter(
            (id, index, ids) =>
                ids.indexOf(id) === index &&
                this.summaries[id]?.isOnline &&
                this.friendIds.includes(id),
        );
        this.fragments = {};
        this.updatesDuringLoad = {};
        this.friendsReady = true;
        this.summaryUpdatesDuringLoad = {};
        this.summaries = Object.fromEntries(
            Object.entries(this.summaries).filter(([id]) =>
                this.friendIds.includes(Number(id)),
            ),
        );
        this.relationshipUpdatesDuringLoad = {};
        this.relationships = Object.fromEntries(
            Object.entries(this.relationships).filter(([id]) =>
                this.friendIds.includes(Number(id)),
            ),
        );
        this.clearResolved();
    }

    updateFriend(
        playerId: number,
        present: boolean,
        relationshipType?: number,
        summary?: FriendSummary,
        added = false,
    ): void {
        if (!this.friendsReady) this.updatesDuringLoad[playerId] = present;
        if (!present || summary) {
            if (!present || !summary?.isOnline)
                this.onlineOrder = this.onlineOrder.filter(id => id !== playerId);
            else if (!this.onlineOrder.includes(playerId))
                this.onlineOrder = added
                    ? [...this.onlineOrder, playerId]
                    : [playerId, ...this.onlineOrder];
            if (!this.friendsReady) this.summaryUpdatesDuringLoad[playerId] = true;
            const next = { ...this.summaries };
            if (present && summary) next[playerId] = { ...summary };
            else delete next[playerId];
            this.summaries = next;
        }
        if (!present || relationshipType !== undefined) {
            if (!this.friendsReady) this.relationshipUpdatesDuringLoad[playerId] = true;
            const next = { ...this.relationships };
            if (present) next[playerId] = relationshipType!;
            else delete next[playerId];
            this.relationships = next;
        }
        this.friendIds = present
            ? [...this.friendIds.filter(id => id !== playerId), playerId]
            : this.friendIds.filter(id => id !== playerId);
        this.clearResolved();
    }

    private clearResolved(): void {
        for (const id of this.sends.keys())
            if (this.friendIds.includes(id)) this.finishSend(id);
        this.pendingIds = this.pendingIds.filter(id => !this.friendIds.includes(id));
        this.acceptingIds = this.acceptingIds.filter(
            id => !this.friendIds.includes(id),
        );
        this.requests = this.requests.filter(
            request => !this.friendIds.includes(request.playerId),
        );
    }

    respond(playerId: number, accept: boolean): boolean {
        if (
            !this.requests.some(request => request.playerId === playerId) ||
            this.acceptingIds.includes(playerId)
        )
            return false;
        this.error = '';
        if (accept) {
            this.acceptingIds = [...this.acceptingIds, playerId];
            socket.send(new AcceptFriendComposer({ playerIds: [playerId] }));
        } else {
            // Decline has no acknowledgement. Match the source widget's immediate dismissal.
            this.requests = this.requests.filter(
                request => request.playerId !== playerId,
            );
            socket.send(
                new DeclineFriendComposer({ declineAll: false, playerIds: [playerId] }),
            );
        }
        return true;
    }

    acceptFailed(playerId: number, errorCode: number): void {
        this.acceptingIds = this.acceptingIds.filter(id => id !== playerId);
        this.error = this.errorText(errorCode);
    }

    requestFailed(errorCode: number): void {
        // This packet has no target ID: never attribute it to a guessed player.
        const unresolved = [...this.sends].filter(
            ([, send]) => send.phase === 'sending',
        );
        if (!unresolved.length) return;
        for (const [id, send] of unresolved) {
            if (unresolved.length === 1) this.finishSend(id);
            else this.sends.set(id, { ...send, phase: 'checking' });
            socket.send(new GetExtendedProfileComposer({ userId: id }));
        }
        this.error = this.errorText(errorCode);
    }

    private errorText(code: number): string {
        const keys: Record<number, string> = {
            1: 'friendlist.error.friendlistownlimit',
            2: 'friendlist.error.friendlistlimitofrequester',
            3: 'friendlist.error.friend_requests_disabled',
            4: 'friendlist.error.requestnotfound',
            7: 'friendlist.error.blocked_by_them',
            8: 'friendlist.error.blocked_by_you',
        };
        return i18n.t(
            keys[code] ?? 'friendlist.request.failed',
            (
                {
                    1: 'Your friend list is full.',
                    2: 'Their friend list is full.',
                    3: 'This player is not accepting friend requests.',
                    4: 'This friend request is no longer available.',
                    7: 'This friend request could not be completed.',
                    8: 'Unblock this player before adding them.',
                } as Record<number, string>
            )[code] ?? 'The friend request could not be completed. Please try again.',
        );
    }

    reset(): void {
        this.timers.disposeAll();
        this.sends.clear();
        this.sentNotices = [];
        this.friendLimit = undefined;
        this.observedProfiles = [];
        this.onlineOrder = [];
        this.summaries = {};
        this.summaryUpdatesDuringLoad = {};
        this.dismissBarNotice();
        this.friendIds = [];
        this.relationships = {};
        this.relationshipUpdatesDuringLoad = {};
        this.requests = [];
        this.pendingIds = [];
        this.acceptingIds = [];
        this.error = '';
        this.friendsReady = false;
        this.requestsReady = false;
        this.initialized = false;
        this.fragments = {};
        this.updatesDuringLoad = {};
    }
}

export const friends = new FriendsState();
