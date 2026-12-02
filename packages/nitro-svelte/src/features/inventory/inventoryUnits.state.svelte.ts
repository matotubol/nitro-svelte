import {
    type AvatarGenderType,
    PetType,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
} from '@nitrodevco/nitro-api';
import {
    GetBotInventoryComposer,
    GetPetInventoryComposer,
} from '@nitrodevco/nitro-packets';
import { room, roomBuild, trading } from '#base/features/room/api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { TimerBag } from '#base/lib/TimerBag';
import { mergeUnitUpdates, sortedUnitValues } from './inventoryUnitList';
import { SvelteMap } from 'svelte/reactivity';

export type UnitTab = 'pets' | 'bots';
export type InventoryPet = {
    kind: 'pet';
    id: number;
    name: string;
    figure: string;
    typeId: number;
    level: number;
    rarityLevel: number;
};
export type InventoryBot = {
    kind: 'bot';
    id: number;
    name: string;
    figure: string;
    gender: AvatarGenderType;
    motto: string;
};
export type InventoryUnit = InventoryPet | InventoryBot;

export function petPosture(pet: InventoryPet): string {
    return pet.typeId === PetType.MONSTERPLANT && pet.level < 7
        ? 'grw' + pet.level
        : 'std';
}

class UnitList<T extends InventoryUnit> {
    items: readonly T[] = $state.raw([]);
    loaded = $state(false);
    timedOut = $state(false);
    selectedId = $state<number | undefined>();
    private pending = false;
    private readonly timers = new TimerBag();
    private readonly updates = new Map<number, T | null>();

    constructor(private readonly request: () => void) {}

    load(): void {
        if (this.loaded || this.pending) return;
        this.pending = true;
        this.updates.clear();
        this.timedOut = false;
        this.timers.timeout(() => {
            this.pending = false;
            this.timedOut = true;
        }, 15000);
        this.request();
    }

    replace(items: readonly T[]): void {
        this.items = mergeUnitUpdates(items, this.updates);
        this.updates.clear();
        this.timers.disposeAll();
        this.pending = false;
        this.timedOut = false;
        this.loaded = true;
    }

    update(id: number, item: T | null): void {
        if (this.pending) this.updates.set(id, item);
        if (item === null) this.items = this.items.filter(row => row.id !== id);
        else if (this.items.some(row => row.id === id))
            this.items = this.items.map(row => (row.id === id ? item : row));
        else this.items = [...this.items, item];
        if (!item && this.selectedId === id) this.selectedId = undefined;
    }

    reset(): void {
        this.timers.disposeAll();
        this.updates.clear();
        this.pending = false;
        this.timedOut = false;
        this.loaded = false;
        this.items = [];
        this.selectedId = undefined;
    }
}

export class InventoryUnitsState {
    readonly pets = new UnitList<InventoryPet>(() => {
        this.fragments.clear();
        socket.send(new GetPetInventoryComposer({}));
    });
    readonly bots = new UnitList<InventoryBot>(() =>
        socket.send(new GetBotInventoryComposer({})),
    );
    search = $state('');
    private type = $state(-1);
    private rarity = $state(-1);
    private placing: { tab: UnitTab; objectId: number } | undefined;
    private readonly fragments = new SvelteMap<number, readonly InventoryPet[]>();
    private fragmentTotal = 0;

    constructor() {
        connectionScope.onReset(() => {
            this.pets.reset();
            this.bots.reset();
            this.fragments.clear();
            this.fragmentTotal = 0;
            this.search = '';
            this.type = -1;
            this.rarity = -1;
        });
        roomScope.onReset(() => {
            this.placing = undefined;
        });
    }

    readonly types = $derived(sortedUnitValues(this.pets.items.map(p => p.typeId)));
    readonly rarities = $derived(
        sortedUnitValues(
            this.pets.items
                .filter(p => p.typeId === PetType.MONSTERPLANT && p.rarityLevel >= 0)
                .map(p => p.rarityLevel),
        ),
    );
    readonly selectedType = $derived(this.types.includes(this.type) ? this.type : -1);
    readonly selectedRarity = $derived(
        this.selectedType === PetType.MONSTERPLANT &&
            this.rarities.includes(this.rarity)
            ? this.rarity
            : -1,
    );
    readonly visiblePets = $derived.by(() => {
        const query = this.search.toLowerCase();
        return this.pets.items.filter(
            p =>
                (this.selectedType === -1 || this.selectedType === p.typeId) &&
                (this.selectedRarity === -1 || this.selectedRarity === p.rarityLevel) &&
                (!query ||
                    p.name.toLowerCase().includes(query) ||
                    i18n
                        .t('pet.type.' + p.typeId)
                        .toLowerCase()
                        .includes(query)),
        );
    });

    setType(type: number): void {
        this.type = type;
        this.rarity = -1;
    }
    setRarity(rarity: number): void {
        this.rarity = rarity;
    }

    receivePets(total: number, index: number, pets: readonly InventoryPet[]): void {
        if (total !== this.fragmentTotal) this.fragments.clear();
        this.fragmentTotal = total;
        this.fragments.set(index, pets);
        if (this.fragments.size !== total) return;
        const ordered = [...this.fragments.entries()].sort(([a], [b]) => a - b);
        this.fragments.clear();
        this.pets.replace(ordered.flatMap(([, group]) => group));
    }

    canPlace(unit: InventoryUnit): boolean {
        return (
            room.isInRoom &&
            !room.isSpectator &&
            !trading.active &&
            (room.isOwner || (unit.kind === 'pet' && room.allowsPets))
        );
    }

    place(unit: InventoryUnit, dragged = false): void {
        const tab = unit.kind === 'bot' ? 'bots' : 'pets';
        if (!this.canPlace(unit) || !this[tab].items.some(item => item.id === unit.id))
            return;
        const type =
            unit.kind === 'bot'
                ? RoomObjectUserType.RentableBot
                : RoomObjectUserType.Pet;
        if (!room.isOwner) {
            if (!dragged) roomBuild.placeUnit(type, unit.id, 0, 0);
            return;
        }
        const objectId = -unit.id;
        if (
            !roomBuild.beginInsert({
                objectId,
                typeId: type,
                category: RoomObjectCategoryEnum.Unit,
                instanceData: unit.figure,
                posture: unit.kind === 'pet' ? petPosture(unit) : undefined,
            })
        )
            return;
        this.placing = { tab, objectId };
        windows.hide('inventory');
    }

    finishPlacement(objectId: number): UnitTab | undefined {
        if (!this.placing || this.placing.objectId !== objectId) return;
        const { tab } = this.placing;
        this.placing = undefined;
        return tab;
    }
}

export const inventoryUnits = new InventoryUnitsState();
