import { GetCreditsInfoComposer } from '@nitrodevco/nitro-packets';

import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';

/** `activitypoint.name.0` — the ducket purse every hotel ships. */
export const ACTIVITY_POINT_TYPE_DUCKETS = 0;
/** `activitypoint.name.5` — diamonds; the only other type with its own icon. */
export const ACTIVITY_POINT_TYPE_DIAMONDS = 5;

/*
 * The player's balances. Connection-scoped: a new server session re-announces every
 * purse, and a stale credit count is worse than none — the catalog gates its purchase
 * button on these numbers.
 *
 * Activity points are a map rather than named fields because the type ids are the
 * hotel's, not the client's: duckets and diamonds are merely the two with artwork.
 */
export class WalletState {
    credits = $state(0);
    silver = $state(0);
    activityPoints: Record<number, number> = $state.raw({});

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    /** Every purse in one lookup, so a price entry can ask for its own currency. */
    activityPointsOf(type: number): number {
        return this.activityPoints[type] ?? 0;
    }

    /** The balances are pushed unprompted, but a reconnect must not race the push. */
    refresh(): void {
        socket.send(new GetCreditsInfoComposer({}));
    }

    setCredits(credits: number): void {
        this.credits = credits;
    }

    setSilver(silver: number): void {
        this.silver = silver;
    }

    setActivityPoints(type: number, amount: number): void {
        this.activityPoints = { ...this.activityPoints, [type]: amount };
    }

    /** The full-purse packet replaces the map; a notification only patches one type. */
    setAllActivityPoints(activityPoints: Record<number, number>): void {
        this.activityPoints = { ...activityPoints };
    }

    reset(): void {
        this.credits = 0;
        this.silver = 0;
        this.activityPoints = {};
    }
}

export const wallet = new WalletState();
