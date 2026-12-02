import { AvatarGenderType } from '@nitrodevco/nitro-api';
import {
    BotAddedToInventoryEventMessage,
    BotInventoryEventMessage,
    BotRemovedFromInventoryEventMessage,
    PetAddedToInventoryEventMessage,
    PetInventoryEventMessage,
    PetRemovedFromInventoryEventMessage,
    type BotInventoryEventMessageType,
    type PetInventoryEventMessageType,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { config } from '#base/runtime/config/config.state.svelte';
import {
    inventoryUnits,
    type InventoryBot,
    type InventoryPet,
} from '../inventoryUnits.state.svelte';

function pet(row: PetInventoryEventMessageType['pets'][number]): InventoryPet {
    const parts = row.parts.flatMap(part => [
        part.layerId,
        part.partId,
        part.paletteId,
    ]);
    return {
        kind: 'pet',
        id: row.id,
        name: row.name,
        typeId: row.typeId,
        level: row.level,
        rarityLevel: row.rarityLevel,
        figure: [row.typeId, row.paletteId, row.color, row.parts.length, ...parts].join(
            ' ',
        ),
    };
}

function bot(row: BotInventoryEventMessageType['bots'][number]): InventoryBot {
    const sex = row.gender.toUpperCase();
    const gender =
        sex === AvatarGenderType.Female || sex === AvatarGenderType.Male
            ? sex
            : AvatarGenderType.Unisex;
    return {
        kind: 'bot',
        id: row.id,
        name: row.name,
        figure: row.figure,
        motto: row.motto,
        gender,
    };
}

export function inventoryUnitsHandler(): void {
    listen(PetInventoryEventMessage, data =>
        inventoryUnits.receivePets(
            data.totalFragments,
            data.fragmentNo,
            data.pets.map(pet),
        ),
    );
    listen(BotInventoryEventMessage, data =>
        inventoryUnits.bots.replace(data.bots.map(bot)),
    );
    listen(PetAddedToInventoryEventMessage, data => {
        inventoryUnits.pets.update(data.pet.id, pet(data.pet));
    });
    listen(BotAddedToInventoryEventMessage, data => {
        if (
            inventoryUnits.bots.items.length >=
                (config.getNumber('inventory.bots.max') ?? 150) &&
            !inventoryUnits.bots.items.some(item => item.id === data.bot.id)
        )
            return;
        inventoryUnits.bots.update(data.bot.id, bot(data.bot));
    });
    listen(PetRemovedFromInventoryEventMessage, data =>
        inventoryUnits.pets.update(data.petId, null),
    );
    listen(BotRemovedFromInventoryEventMessage, data =>
        inventoryUnits.bots.update(data.botId, null),
    );
}
