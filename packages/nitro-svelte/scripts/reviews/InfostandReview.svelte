<script lang="ts">
    import {
        AvatarGenderType,
        RoomObjectCategoryEnum,
        RoomObjectUserType,
    } from '@nitrodevco/nitro-api';
    import InfostandFurniture from '../../src/features/room/infostand/components/InfostandFurniture.svelte';
    import InfostandPlayer from '../../src/features/room/infostand/components/InfostandPlayer.svelte';
    import { infostand } from '../../src/features/room/infostand/infostand.state.svelte';
    import { infostandFurniturePermissions } from '../../src/features/room/infostand/infostandPermissions';
    import { furniData } from '../../src/core/furniData.state.svelte';
    import { config } from '../../src/core/config.state.svelte';
    import ToolbarView from '../../src/app/toolbar/ToolbarView.svelte';
    const item =
        Object.values(furniData.floorItems).find(
            item => item.className === 'soft_sofachair_norja',
        ) ?? Object.values(furniData.floorItems)[0];
    const info = {
        name: item.localizedName,
        description: item.description,
        ownerId: 1,
        objectId: 1,
        ownerName: 'Alice',
        typeId: item.id,
        type: item.className,
        category: RoomObjectCategoryEnum.Floor,
        usagePolicy: 2,
        direction: 90,
        state: 0,
        color: 0,
    };
    const unit = {
        objectId: 1,
        webId: 99,
        name: 'Alice',
        motto: 'Welcome to my room!',
        figure: 'hd-180-1.hr-100-40.ch-210-66.lg-270-82.sh-290-80',
        gender: AvatarGenderType.Male,
        userType: RoomObjectUserType.User,
        activityPoints: 1250,
        carryItem: 1,
    };
    config.set({ ...config.values, 'activity.point.display.enabled': true });
    infostand.setRelationships(99, [
        { type: 1, count: 3, userId: 2, name: 'Bob', figure: '' },
        { type: 2, count: 1, userId: 3, name: 'Cara', figure: '' },
    ]);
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
                owner = !owner;
            }}>{owner ? 'Owner' : 'Visitor'} permissions</button
        >
        <span>{action}</span>
    </div>
    {#if open}<div class="absolute right-[5px] bottom-[57px] max-w-full">
            {#if mode === 'furniture'}<InfostandFurniture
                    {info}
                    {permissions}
                    onclose={() => (open = false)}
                    onaction={value => (action = `Fixture action: ${value}`)}
                />
            {:else}<InfostandPlayer {unit} onclose={() => (open = false)} />{/if}
        </div>{/if}
    <ToolbarView />
</div>
