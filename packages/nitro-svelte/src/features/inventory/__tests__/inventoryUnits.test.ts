import { afterEach, expect, it, vi } from 'vitest';
import { AvatarGenderType, RoomObjectUserType } from '@nitrodevco/nitro-api';
import {
    BotInventoryEventMessage,
    BotAddedToInventoryEventMessage,
    PetInventoryEventMessage,
    PetAddedToInventoryEventMessage,
    PlaceBotComposer,
    PlacePetComposer,
    UnseenItemsEventMessage,
} from '@nitrodevco/nitro-packets';
import {
    decodePackets,
    encodePacket,
    type WireValue,
} from '#base/runtime/net/wireCodec';
import { incomingHeaderOf, outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';
import { room, roomBuild } from '#base/features/room/api';
import {
    inventoryUnits as units,
    type InventoryPet,
} from '../inventoryUnits.state.svelte';
import { inventoryUnseen } from '../inventoryUnseen.state.svelte';

const wire = (fields: WireValue[]) =>
    decodePackets(encodePacket(1, fields)).wrappers[0];
const petFields = [15, 'Fern', 16, 1, 'ffbb00', 3, 1, 5, 6, 7, 2, 8];
const botFields = [23, 'Ada', 'Hello', 'F', 'hd-180-1'];
const pet = (id: number, name: string, typeId = 16): InventoryPet => ({
    kind: 'pet',
    id,
    name,
    typeId,
    figure: '16 1 ffbb00 0',
    level: 2,
    rarityLevel: 8,
});

afterEach(() => {
    connectionScope.reset();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

it('consumes the full bot and pet records, including a custom part and the arrival flag', () => {
    const p = wire([2, 1, 1, ...petFields]);
    expect(new PetInventoryEventMessage().parse(p)).toMatchObject({
        totalFragments: 2,
        fragmentNo: 1,
        pets: [
            {
                id: 15,
                name: 'Fern',
                typeId: 16,
                breedId: 3,
                parts: [{ layerId: 5, partId: 6, paletteId: 7 }],
                level: 2,
                rarityLevel: 8,
            },
        ],
    });
    expect(p.bytesAvailable).toBe(false);
    expect(
        new PetAddedToInventoryEventMessage().parse(wire([...petFields, false]))
            .openInventory,
    ).toBe(false);
    const b = wire([1, ...botFields]);
    expect(new BotInventoryEventMessage().parse(b).bots).toEqual([
        { id: 23, name: 'Ada', motto: 'Hello', gender: 'F', figure: 'hd-180-1' },
    ]);
    expect(b.bytesAvailable).toBe(false);
    expect(
        new BotAddedToInventoryEventMessage().parse(wire([...botFields, true]))
            .openInventory,
    ).toBe(true);
    expect(() => new PetInventoryEventMessage().parse(wire([2, 2, 0]))).toThrow();
    expect(() =>
        new PetInventoryEventMessage().parse(
            wire([1, 0, 1, ...petFields.slice(0, -1)]),
        ),
    ).toThrow();
    expect(() => new BotInventoryEventMessage().parse(wire([-1]))).toThrow();
    expect(incomingHeaderOf(BotInventoryEventMessage)).toBe(2902);
    expect(incomingHeaderOf(PetInventoryEventMessage)).toBe(3259);
    expect(outgoingHeaderOf(PlaceBotComposer)).toBe(1555);
    expect(outgoingHeaderOf(PlacePetComposer)).toBe(314);
});

it('assembles out-of-order pet fragments and preserves additions and removals received during loading', () => {
    vi.spyOn(socket, 'send').mockImplementation(() => undefined);
    units.pets.load();
    units.receivePets(2, 1, [pet(2, 'Fern')]);
    units.pets.update(2, null);
    units.pets.update(3, pet(3, 'Moss'));
    expect(units.pets.loaded).toBe(false);
    units.receivePets(2, 0, [pet(1, 'Rex', 0)]);
    expect(units.pets.items.map(p => p.id)).toEqual([1, 3]);
    units.setType(16);
    units.setRarity(8);
    expect(units.visiblePets.map(p => p.name)).toEqual(['Moss']);
    units.search = 'rex';
    expect(units.visiblePets).toEqual([]);
    units.setType(0);
    expect(units.selectedRarity).toBe(-1);
    expect(units.visiblePets[0].name).toBe('Rex');
});

it('retries a silent server and keeps an acknowledged empty inventory distinct', () => {
    vi.useFakeTimers();
    const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
    units.bots.load();
    units.bots.load();
    expect(send).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(15000);
    expect(units.bots.timedOut).toBe(true);
    expect(units.bots.loaded).toBe(false);
    units.bots.load();
    expect(send).toHaveBeenCalledTimes(2);
    units.bots.replace([]);
    expect(units.bots.loaded).toBe(true);
    expect(units.bots.timedOut).toBe(false);
});

it('only guest pets allowed by the room place immediately; owners use the signed placement ghost', () => {
    room.phase = 'ready';
    room.id = 5;
    room.setEntrySettings(5, 0, true);
    const fern = pet(9, 'Fern');
    units.receivePets(1, 0, [fern]);
    const ada = {
        kind: 'bot' as const,
        id: 1,
        name: 'Ada',
        figure: 'hd-180-1',
        motto: '',
        gender: AvatarGenderType.Female,
    };
    units.bots.replace([ada]);
    const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
    const mover = vi.spyOn(roomBuild, 'beginInsert').mockReturnValue(true);
    expect(units.canPlace(ada)).toBe(false);
    units.place(fern, true);
    expect(send).not.toHaveBeenCalled();
    units.place(fern);
    expect(send.mock.calls[0][0].compose()).toEqual([9, 0, 0]);
    room.setOwner(true);
    units.place(ada);
    expect(mover).toHaveBeenCalledWith(
        expect.objectContaining({
            objectId: -1,
            typeId: RoomObjectUserType.RentableBot,
        }),
    );
    expect(units.finishPlacement(-2)).toBeUndefined();
    expect(units.finishPlacement(-1)).toBe('bots');
    expect(units.bots.items).toHaveLength(1);
});

it('merges server unseen ids and clears only the visited inventory category', () => {
    const data = new UnseenItemsEventMessage().parse(wire([2, 3, 2, 7, 8, 5, 1, 9]));
    inventoryUnseen.receive(data.categories);
    inventoryUnseen.receive(data.categories);
    const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
    expect(inventoryUnseen.count('pets')).toBe(2);
    inventoryUnseen.markSeen('pets');
    expect(send.mock.calls[0][0].compose()).toEqual([3]);
    expect(inventoryUnseen.count('pets')).toBe(0);
    expect(inventoryUnseen.count('bots')).toBe(1);
});
