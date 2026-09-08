import type { AvatarGenderType } from '@nitrodevco/nitro-api';
import {
    AcceptFriendComposer,
    FindNewFriendsComposer,
    FollowFriendComposer,
    DeclineFriendComposer,
    GetFriendRequestsComposer,
    MessengerInitComposer,
    RequestFriendComposer,
    SetRelationshipStatusComposer,
} from '@nitrodevco/nitro-packets';
import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';
import { user } from '#base/features/user/api';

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
    'loading' | 'available' | 'pending' | 'incoming' | 'friends';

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
    acceptingIds: readonly number[] = $state.raw([]);
    error = $state('');
    private friendsReady = $state(false);
    private requestsReady = $state(false);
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
        if (this.pendingIds.includes(playerId)) return 'pending';
        return this.friendsReady && this.requestsReady ? 'available' : 'loading';
    }

    request(playerId: number): boolean {
        if (
            !Number.isInteger(playerId) ||
            playerId <= 0 ||
            playerId > 0x7fffffff ||
            playerId === user.userId ||
            this.status(playerId) !== 'available' ||
            user.ignoredUserIds.includes(playerId)
        )
            return false;
        this.error = '';
        // Pending is local intent, not a success acknowledgement or friendship.
        this.pendingIds = [...this.pendingIds, playerId];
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
            if (index >= 0) next[index] = { ...request };
            else next.push({ ...request });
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
        if (!this.pendingIds.length) return;
        this.pendingIds = [];
        this.error = this.errorText(errorCode);
    }

    private errorText(code: number): string {
        return (
            (
                {
                    1: 'Your friend list is full.',
                    2: 'Their friend list is full.',
                    3: 'This player is not accepting friend requests.',
                    4: 'This friend request is no longer available.',
                    7: 'This friend request could not be completed.',
                    8: 'Unblock this player before adding them.',
                } as Record<number, string>
            )[code] ?? 'The friend request could not be completed. Please try again.'
        );
    }

    reset(): void {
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
