import { MAX_EQUIPPED_BADGES } from '@nitrodevco/nitro-api';
import {
    GetBadgesComposer,
    GetSelectedBadgesComposer,
    SetActivatedBadgesComposer,
} from '@nitrodevco/nitro-packets';
import { user } from '#base/features/user/api';
import { config } from '#base/runtime/config/config.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { TimerBag } from '#base/lib/TimerBag';
import {
    ALL_BADGE_RARITIES,
    BADGE_PAGE_SIZE,
    badgeRarityFilters,
    passesBadgeFilter,
    mergeBadgeInventory,
    normalizeEquippedBadges,
} from './inventoryBadge';
import type { BadgeFilter, EquippedBadge, InventoryBadge } from './inventoryBadge';

/** Connection-owned inventory and confirmed equipment survive window/room changes. */
export class InventoryBadgesState {
    badges: readonly InventoryBadge[] = $state.raw([]);
    equipped: readonly EquippedBadge[] = $state.raw([]);
    isLoaded = $state(false);
    isEquipmentLoaded = $state(false);
    isSaving = $state(false);
    requestTimedOut = $state(false);
    selectedCode = $state('');
    filter: BadgeFilter = $state('all');
    rarityFilter = $state(ALL_BADGE_RARITIES);
    searchText = $state('');
    page = $state(0);
    // Reactive so resetting an unfinished request wakes an already-mounted tab.
    private isRequested = $state(false);
    private readonly responseTimers = new TimerBag();
    private waitingForList = false;
    private waitingForEquipment = false;

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    readonly uncommonEnabled = $derived(
        config.values['badge_rarity.uncommon'] === true,
    );
    readonly rarityFilters = $derived(
        badgeRarityFilters(this.badges, this.uncommonEnabled),
    );
    readonly effectiveRarityFilter = $derived(
        this.rarityFilters.length > 2 && this.rarityFilters.includes(this.rarityFilter)
            ? this.rarityFilter
            : ALL_BADGE_RARITIES,
    );
    readonly visibleBadges = $derived(
        this.badges.filter(
            badge =>
                !this.equipped.some(active => active.code === badge.code) &&
                passesBadgeFilter(
                    badge,
                    this.filter,
                    this.effectiveRarityFilter,
                    this.searchText,
                    this.uncommonEnabled,
                ),
        ),
    );
    readonly pageCount = $derived(
        Math.max(1, Math.ceil(this.visibleBadges.length / BADGE_PAGE_SIZE)),
    );
    readonly currentPage = $derived(Math.min(this.page, this.pageCount - 1));
    readonly pageBadges = $derived(
        this.visibleBadges.slice(
            this.currentPage * BADGE_PAGE_SIZE,
            (this.currentPage + 1) * BADGE_PAGE_SIZE,
        ),
    );
    readonly selectedBadge = $derived(
        this.badges.find(badge => badge.code === this.selectedCode),
    );
    readonly selectedIsEquipped = $derived(
        this.equipped.some(badge => badge.code === this.selectedCode),
    );
    readonly canToggle = $derived(
        this.isLoaded &&
            this.isEquipmentLoaded &&
            !this.isSaving &&
            !this.requestTimedOut &&
            !!this.selectedBadge &&
            (this.selectedIsEquipped || this.equipped.length < MAX_EQUIPPED_BADGES),
    );

    requestBadges(): void {
        if (this.isRequested || user.userId <= 0) return;
        this.isRequested = true;
        this.waitForResponses(true);
        socket.send(new GetBadgesComposer({}));
        socket.send(new GetSelectedBadgesComposer({ userId: user.userId }));
    }

    loadBadges(badges: readonly InventoryBadge[]): void {
        // Preserve grants received after the list request, including before its last fragment.
        this.badges = mergeBadgeInventory(badges, this.isLoaded ? [] : this.badges);
        this.isLoaded = true;
        this.waitingForList = false;
        this.finishResponse();
        this.preserveSelection();
    }

    receiveBadge(badge: InventoryBadge): void {
        if (badge.id <= 0 || !badge.code) return;
        this.badges = [
            { ...badge, unseen: true },
            ...this.badges.filter(item => item.code !== badge.code),
        ];
        this.preserveSelection();
    }

    applyEquipped(badges: readonly EquippedBadge[]): void {
        this.equipped = normalizeEquippedBadges(badges);
        this.badges = this.badges.map(badge => {
            const equipped = this.equipped.find(active => active.code === badge.code);
            return equipped
                ? { ...badge, ownerCount: equipped.ownerCount, rarity: equipped.rarity }
                : badge;
        });
        this.isEquipmentLoaded = true;
        this.isSaving = false;
        this.waitingForEquipment = false;
        this.finishResponse();
        this.preserveSelection();
    }

    toggleSelected(): void {
        if (!this.canToggle) return;
        const badgeCodes = this.equipped
            .filter(badge => badge.code !== this.selectedCode)
            .map(badge => badge.code);
        if (!this.selectedIsEquipped) badgeCodes.push(this.selectedCode);
        this.isSaving = true;
        this.waitForResponses(false);
        socket.send(new SetActivatedBadgesComposer({ badgeCodes }));
    }

    /** A timed-out write may have committed: recover by reading, never replaying the mutation. */
    retryRequest(): void {
        if (!this.requestTimedOut || user.userId <= 0) return;
        this.waitForResponses(!this.isLoaded);
        if (!this.isLoaded) socket.send(new GetBadgesComposer({}));
        socket.send(new GetSelectedBadgesComposer({ userId: user.userId }));
    }

    private waitForResponses(list: boolean): void {
        this.responseTimers.disposeAll();
        this.waitingForList = list;
        this.waitingForEquipment = true;
        this.requestTimedOut = false;
        this.responseTimers.timeout(() => {
            this.requestTimedOut = true;
        }, 15000);
    }

    private finishResponse(): void {
        if (this.waitingForList || this.waitingForEquipment) return;
        this.responseTimers.disposeAll();
        this.requestTimedOut = false;
    }

    select(code: string): void {
        if (this.badges.some(badge => badge.code === code)) this.selectedCode = code;
    }

    setFilter(filter: BadgeFilter): void {
        this.filter = filter;
        this.page = 0;
    }

    setRarityFilter(rarity: number): void {
        this.rarityFilter = this.rarityFilters.includes(rarity)
            ? rarity
            : ALL_BADGE_RARITIES;
        this.page = 0;
    }

    setSearchText(text: string): void {
        this.searchText = text;
        this.page = 0;
    }

    changePage(page: number): void {
        if (Number.isInteger(page))
            this.page = Math.max(0, Math.min(this.pageCount - 1, page));
    }

    markSeen(): void {
        this.badges = this.badges.map(badge =>
            badge.unseen ? { ...badge, unseen: false } : badge,
        );
    }

    private preserveSelection(): void {
        if (this.selectedBadge) return;
        this.selectedCode =
            this.visibleBadges.at(0)?.code ?? this.badges.at(0)?.code ?? '';
    }

    reset(): void {
        this.responseTimers.disposeAll();
        this.waitingForList = false;
        this.waitingForEquipment = false;
        this.requestTimedOut = false;
        this.badges = [];
        this.equipped = [];
        this.isLoaded = false;
        this.isEquipmentLoaded = false;
        this.isSaving = false;
        this.isRequested = false;
        this.selectedCode = '';
        this.filter = 'all';
        this.rarityFilter = ALL_BADGE_RARITIES;
        this.searchText = '';
        this.page = 0;
    }
}

export const inventoryBadges = new InventoryBadgesState();
