import {
    GetExtendedProfileComposer,
    type ExtendedProfileMessageType,
    type GuildMembershipsMessageType,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { user } from '../user.state.svelte';
import {
    requestPlayerDetails,
    requestRelationships,
    updatePlayerDetails,
} from './playerDetails.state.svelte';

class ProfileState {
    targetId = $state(0);
    data = $state.raw<ExtendedProfileMessageType>();
    timedOut = $state(false);
    private readonly reads = new TimerBag();
    private roomUserId = 0;

    inspectRoomPlayer(id: number): () => void {
        this.roomUserId = id;
        if (!this.isViewing(id))
            socket.send(new GetExtendedProfileComposer({ userId: id }));
        requestPlayerDetails(id);
        return () => {
            if (this.roomUserId === id) this.roomUserId = 0;
        };
    }

    private isViewing(id: number) {
        return id === this.targetId && windows.isVisible('profile');
    }

    refresh(id: number, includeOutgoingRequest = false) {
        if (
            id > 0 &&
            (includeOutgoingRequest || this.isViewing(id) || this.roomUserId === id)
        )
            socket.send(new GetExtendedProfileComposer({ userId: id }));
    }

    friendsChanged() {
        const id = user.userId;
        if (id > 0 && (this.isViewing(id) || this.roomUserId === id))
            requestRelationships(id);
    }

    open(id: number): void {
        if (
            !Number.isSafeInteger(id) ||
            id <= 0 ||
            id > 0x7fffffff ||
            !socket.isAuthenticated
        )
            return;
        this.reset();
        this.targetId = id;
        windows.show('profile');
        socket.send(new GetExtendedProfileComposer({ userId: id }));
        this.reads.timeout(() => {
            this.timedOut = true;
        }, 10000);
    }

    receive(data: ExtendedProfileMessageType): void {
        const viewing = this.isViewing(data.userId);
        if (!viewing && this.roomUserId !== data.userId) return;
        updatePlayerDetails(data.userId, {
            favouriteGroup:
                !data.isHidden || data.userId === user.userId
                    ? (data.guilds.find(guild => guild.favourite) ?? null)
                    : undefined,
            badgeRank: data.badgeSummary?.rank,
        });
        if (!viewing) return;
        this.reads.disposeAll();
        this.timedOut = false;
        this.data = data;
        if (this.roomUserId !== data.userId) requestPlayerDetails(data.userId);
    }

    receiveMemberships(data: GuildMembershipsMessageType): void {
        if (user.userId > 0)
            updatePlayerDetails(user.userId, {
                favouriteGroup: data.guilds.find(guild => guild.favourite) ?? null,
            });
        if (this.data && this.data.userId === user.userId)
            this.data = { ...this.data, guilds: data.guilds };
    }

    close(): void {
        this.reset();
        windows.hide('profile');
    }

    disconnect(): void {
        this.close();
        this.roomUserId = 0;
    }

    private reset(): void {
        this.reads.disposeAll();
        this.targetId = 0;
        this.data = undefined;
        this.timedOut = false;
    }
}

export const profile = new ProfileState();
export const openProfile = (userId: number): void => profile.open(userId);
export const refreshViewedProfile = (id: number) => profile.refresh(id);
export const inspectRoomPlayer = (userId: number) => profile.inspectRoomPlayer(userId);
