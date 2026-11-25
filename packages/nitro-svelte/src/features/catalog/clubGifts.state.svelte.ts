import {
    GetClubGiftInfoComposer,
    SelectClubGiftComposer,
    type ClubGiftInfoEventMessageType,
    type ClubGiftSelectedEventMessageType,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { toCatalogOffer, type CatalogOffer } from './catalogOffer';

type GiftChoice = {
    offer: CatalogOffer;
    vip: boolean;
    daysRequired: number;
    selectable: boolean;
};
type Shelf = Pick<
    ClubGiftInfoEventMessageType,
    'daysUsed' | 'daysUntilNext' | 'available' | 'nextClaim'
> & { choices: GiftChoice[] };
type Claim = { number: number; code: string };
type Phase = 'idle' | 'loading' | 'ready' | 'claiming' | 'failed';

class ClubGiftsState {
    shelf = $state.raw<Shelf>();
    phase = $state<Phase>('idle');
    outcome = $state<'granted' | 'refused'>();
    private pending: Claim | undefined;
    selection = $state.raw<{ choice: GiftChoice; number: number }>();
    private readonly timers = new TimerBag();

    constructor() {
        connectionScope.onReset(() => {
            this.timers.disposeAll();
            this.shelf = undefined;
            this.pending = undefined;
            this.selection = undefined;
            this.outcome = undefined;
            this.phase = 'idle';
        });
    }

    refresh(): void {
        if (this.phase === 'loading' || this.phase === 'claiming') return;
        this.outcome = undefined;
        this.phase = 'loading';
        this.awaitReply();
        socket.send(new GetClubGiftInfoComposer({}));
    }

    apply(info: ClubGiftInfoEventMessageType): void {
        if (this.shelf && info.nextClaim < this.shelf.nextClaim) return;
        const eligibility = new Map(info.gifts.map(gift => [gift.offerId, gift]));
        const choices: GiftChoice[] = [];
        for (const item of info.offers) {
            const offer = toCatalogOffer(item);
            const gift = eligibility.get(item.id);
            if (offer && gift)
                choices.push({
                    offer,
                    vip: gift.vip,
                    daysRequired: gift.daysRequired,
                    selectable: gift.selectable,
                });
        }
        this.shelf = {
            daysUsed: info.daysUsed,
            daysUntilNext: info.daysUntilNext,
            nextClaim: info.nextClaim,
            available: info.available,
            choices,
        };
        this.selection = undefined;
        if (!this.pending) {
            this.phase = 'ready';
            this.timers.disposeAll();
        }
    }

    choose(choice: GiftChoice): void {
        const shelf = this.shelf;
        if (
            this.phase === 'ready' &&
            shelf?.choices.includes(choice) &&
            choice.selectable
        )
            this.selection = { choice, number: shelf.nextClaim };
    }

    dismissSelection(): void {
        this.selection = undefined;
    }

    confirm(): void {
        if (this.phase !== 'ready' || !this.selection) return;
        const { choice, number } = this.selection;
        this.selection = undefined;
        const code = choice.offer.localizationId;
        this.outcome = undefined;
        this.pending = { number, code };
        this.phase = 'claiming';
        this.awaitReply();
        socket.send(
            new SelectClubGiftComposer({ productCode: code, claimNumber: number }),
        );
    }

    settle(result: ClubGiftSelectedEventMessageType): void {
        if (
            this.pending?.number !== result.claimNumber ||
            this.pending.code !== result.code
        )
            return;
        this.pending = undefined;
        this.outcome = result.granted ? 'granted' : 'refused';
        this.phase = 'loading';
        this.awaitReply();
    }

    private awaitReply(): void {
        this.timers.disposeAll();
        this.timers.timeout(() => {
            this.pending = undefined;
            this.phase = 'failed';
        }, 10_000);
    }
}

export const clubGifts = new ClubGiftsState();
