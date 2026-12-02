<script lang="ts">
    import {
        AvatarGenderType,
        RoomObjectCategoryEnum,
        RoomObjectUserType,
    } from '@nitrodevco/nitro-api';
    import type { PetInfoMessageType } from '@nitrodevco/nitro-packets';
    import InfostandBot from '../../src/features/room/infostand/components/InfostandBot.svelte';
    import InfostandFurniture from '../../src/features/room/infostand/components/InfostandFurniture.svelte';
    import InfostandPet from '../../src/features/room/infostand/components/InfostandPet.svelte';
    import InfostandPlayer from '../../src/features/room/infostand/components/InfostandPlayer.svelte';
    import { updatePlayerDetails } from '../../src/features/user/profile/playerDetails.state.svelte';
    import { infostandFurniturePermissions } from '../../src/features/room/infostand/infostandPermissions';
    import { catalogNavigation } from '../../src/features/catalog/api';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { config } from '../../src/runtime/config/config.state.svelte';
    import ToolbarView from '../../src/app/toolbar/ToolbarView.svelte';
    const furniture = Object.values(furniData.floorItems);
    const samples = ['soft_sofachair_norja', 'firework', 'dragon', 'wildwest_bgtrain']
        .map(name => furniture.find(item => item.className.includes(name)))
        .filter(item => item !== undefined);
    let selected = $state(samples[0]?.id ?? furniture[0].id);
    const item = $derived(furniData.floorItems[selected]);
    const info = $derived({
        name: item.localizedName,
        description: item.description,
        ownerId: 1,
        objectId: 1,
        ownerName: 'Alice',
        purchaseOfferId: item.purchaseOfferId,
        typeId: item.id,
        type: item.className,
        category: RoomObjectCategoryEnum.Floor,
        usagePolicy: 2,
        direction: 90,
        state: 0,
        color: 0,
    });
    const unit = {
        objectId: 1,
        webId: 99,
        name: 'Alice',
        motto: 'Welcome to my room!',
        figure: 'hd-180-1.hr-100-40.ch-210-66.lg-270-82.sh-290-80',
        gender: AvatarGenderType.Male,
        userType: RoomObjectUserType.User,
        achievementScore: 1250,
        carryItem: 1,
    };
    const pet = {
        ...unit,
        name: 'Pixel',
        figure: '0 0 FFFFFF',
        userType: RoomObjectUserType.Pet,
    };
    const petInfo: PetInfoMessageType = {
        petId: pet.webId,
        name: pet.name,
        level: 5,
        maxLevel: 20,
        experience: 240,
        experienceRequiredToLevel: 300,
        energy: 75,
        maxEnergy: 100,
        nutrition: 66,
        maxNutrition: 100,
        respect: 12,
        ownerId: 1,
        age: 20,
        ownerName: 'Alice',
        breedId: 0,
        hasFreeSaddle: false,
        isRiding: false,
        skillThresholds: [],
        accessRights: 0,
        canBreed: false,
        canHarvest: false,
        canRevive: false,
        rarityLevel: 0,
        maxWellBeingSeconds: 0,
        remainingWellBeingSeconds: 0,
        remainingGrowingSeconds: 0,
        hasBreedingPermission: false,
    };
    const bot = {
        ...unit,
        name: 'Frank',
        motto: 'Happy to help.',
        ownerName: 'Alice',
        userType: RoomObjectUserType.RentableBot,
    };
    const plainBot = { ...bot, name: 'Guide', userType: RoomObjectUserType.Bot };
    const plant = { ...pet, webId: 100, name: 'Sprout', figure: '16 0 FFFFFF' };
    const plantInfo = {
        ...petInfo,
        petId: plant.webId,
        name: plant.name,
        rarityLevel: 2,
        maxWellBeingSeconds: 2400,
        remainingWellBeingSeconds: 1800,
        remainingGrowingSeconds: 120,
    };
    config.set({ ...config.values, 'activity.point.display.enabled': true });
    updatePlayerDetails(99, {
        badges: [{ slot: 1, code: 'ADM', ownerCount: 12, rarity: 0 }],
        relationships: [
            { type: 1, count: 3, userId: 2, name: 'Bob', figure: '' },
            { type: 2, count: 1, userId: 3, name: 'Cara', figure: '' },
        ],
    });
    let mode = $state('furniture');
    let owner = $state(true);
    let open = $state(true);
    let action = $state('');
    const permissions = $derived(
        infostandFurniturePermissions({
            category: info.category,
            owned: owner,
            roomOwner: false,
            controllerLevel: 0,
            moderator: false,
            spectator: false,
            stickie: false,
            usagePolicy: 2,
            useEnabled: true,
        }),
    );
</script>

<div class="fixed inset-0 overflow-hidden bg-black text-white">
    <div class="flex flex-wrap gap-4 p-3">
        <select aria-label="Furniture sample" bind:value={selected} class="bg-[#333]">
            {#each samples as sample}<option value={sample.id}
                    >{sample.localizedName} ({sample.className})</option
                >{/each}
        </select>
        <button
            onclick={() => {
                mode = 'furniture';
                open = true;
            }}>Furniture</button
        >
        <button
            onclick={() => {
                mode = 'player';
                open = true;
            }}>Player</button
        >
        <button
            onclick={() => {
                mode = 'pet';
                open = true;
            }}>Pet</button
        >
        <button
            onclick={() => {
                mode = 'bot';
                open = true;
            }}>Bot</button
        >
        <button
            onclick={() => {
                mode = 'plain-bot';
                open = true;
            }}>Plain bot</button
        >
        <button
            onclick={() => {
                mode = 'plant';
                open = true;
            }}>Monsterplant</button
        >
        <button
            onclick={() => {
                owner = !owner;
            }}>{owner ? 'Owner' : 'Visitor'} permissions</button
        >
        <span>{action}</span>
    </div>
    {#if open}<div class="absolute right-1 bottom-[58px] max-w-full">
            {#if mode === 'furniture'}<InfostandFurniture
                    {info}
                    {permissions}
                    onclose={() => (open = false)}
                    onaction={value => (action = `Fixture action: ${value}`)}
                    onbuy={offer => {
                        catalogNavigation.openOffer(offer);
                        action = `Fixture offer: ${offer}`;
                    }}
                    onplacemore={owner
                        ? () => (action = 'Fixture action: place more')
                        : undefined}
                />
            {:else if mode === 'pet'}
                <InfostandPet
                    unit={pet}
                    info={petInfo}
                    onclose={() => (open = false)}
                    onbuyfood={() => (action = 'Fixture action: buy food')}
                />
            {:else if mode === 'bot'}
                <InfostandBot unit={bot} onclose={() => (open = false)} />
            {:else if mode === 'plain-bot'}
                <InfostandBot unit={plainBot} onclose={() => (open = false)} />
            {:else if mode === 'plant'}
                <InfostandPet
                    unit={plant}
                    info={plantInfo}
                    onclose={() => (open = false)}
                    onbuyfood={() => (action = 'Fixture action: buy food')}
                />
            {:else}<InfostandPlayer {unit} onclose={() => (open = false)} />{/if}
        </div>{/if}
    <ToolbarView />
</div>
