import { UnseenItemCategory as Category } from '@nitrodevco/nitro-api';
import {
    ResetUnseenItemIdsComposer,
    ResetUnseenItemsComposer,
} from '@nitrodevco/nitro-packets';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';
import type { InventoryTab } from './inventory.state.svelte';
const categories = {
    furni: [Category.OwnedFurni, Category.RentedFurni],
    pets: [Category.Pet],
    badges: [Category.Badge],
    bots: [Category.Bot],
} as const;
export class InventoryUnseenState {
    private readonly entries = new SvelteMap<number, SvelteSet<number>>();
    private readonly seenFurniture = new SvelteSet<number>();

    get total(): number {
        return (
            this.count('furni') +
            this.count('pets') +
            this.count('bots') +
            this.count('badges')
        );
    }

    constructor() {
        connectionScope.onReset(() => {
            this.entries.clear();
            this.seenFurniture.clear();
        });
    }
    receive(groups: readonly { category: number; itemIds: readonly number[] }[]): void {
        for (const { category, itemIds } of groups) {
            let ids = this.entries.get(category);
            if (!ids) {
                ids = new SvelteSet<number>();
                this.entries.set(category, ids);
            }
            for (const id of itemIds) {
                if (category !== Category.OwnedFurni || !this.seenFurniture.has(id))
                    ids.add(id);
            }
        }
    }
    has(tab: InventoryTab, id: number): boolean {
        return categories[tab].some(category => this.entries.get(category)?.has(id));
    }
    count(tab: InventoryTab): number {
        return categories[tab].reduce<number>(
            (sum, category) => sum + (this.entries.get(category)?.size ?? 0),
            0,
        );
    }
    removeFurniture(itemId: number): void {
        for (const category of categories.furni)
            this.entries.get(category)?.delete(itemId);
        this.seenFurniture.delete(itemId);
    }

    retainFurniture(held: ReadonlySet<number>): void {
        for (const category of categories.furni)
            for (const id of this.entries.get(category) ?? [])
                if (!held.has(id)) this.removeFurniture(id);
        for (const id of this.seenFurniture)
            if (!held.has(id)) this.seenFurniture.delete(id);
    }

    markSeen(tab: InventoryTab): void {
        for (const category of categories[tab]) {
            const ids = this.entries.get(category);
            if (!ids?.size) continue;
            this.entries.delete(category);
            if (category === Category.OwnedFurni) {
                const seen = [...ids];
                for (const id of seen) this.seenFurniture.add(id);
                // Only acknowledge the copies displayed before this tab closed.
                for (let i = 0; i < seen.length; i += 512)
                    socket.send(
                        new ResetUnseenItemIdsComposer({
                            category,
                            itemIds: seen.slice(i, i + 512),
                        }),
                    );
            } else socket.send(new ResetUnseenItemsComposer({ category }));
        }
    }
}
export const inventoryUnseen = new InventoryUnseenState();
