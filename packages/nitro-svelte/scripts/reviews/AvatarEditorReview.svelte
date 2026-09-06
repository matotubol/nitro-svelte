<script lang="ts">
    import {
        RoomObjectVariableEnum,
        type IFurnitureData,
        AvatarGenderType,
    } from '@nitrodevco/nitro-api';
    import type { RoomStage } from '@nitrodevco/nitro-renderer';
    import ClothingView from '../../src/features/clothing/ClothingView.svelte';
    import { clothing } from '../../src/core/clothing/clothing.state.svelte';
    import { furniData } from '../../src/core/furniData.state.svelte';
    import { room } from '../../src/core/room/room.state.svelte';
    import { untrack } from 'svelte';
    import AvatarEditorView from '../../src/features/avatarEditor/AvatarEditorView.svelte';
    import { avatarEditor as editor } from '../../src/features/avatarEditor/avatarEditor.state.svelte';
    import { catalogNavigation } from '../../src/core/catalogNavigation.state.svelte';
    import { config } from '../../src/core/config.state.svelte';
    import { user } from '../../src/core/user/user.state.svelte';
    import { socket } from '../../src/core/net/socket.svelte';
    import { windows } from '../../src/core/windows.state.svelte';
    import { figureData } from '../../src/core/figureData.state.svelte';
    let lastPacket = $state('No action');
    const figure = 'hd-180-1.hr-100-45.ch-210-66.lg-270-82.sh-290-80';
    config.set({
        ...config.values,
        'avatareditor.effects.buy.button.catalog.page.name': 'effects',
    });
    user.setFigure(figure, 'M');
    user.setName('Editor preview', false);
    user.clubLevel = 2;
    socket.phase = 'ready';
    socket.send = packet => {
        lastPacket = `${packet.constructor.name}: ${JSON.stringify(packet.compose())}`;
        return true;
    };
    let bindingIds: number[] = [];
    const showClothing = () => {
        const type = figureData.data.setTypes?.find(type => type.type === 'hr');
        const set = type?.sets?.find(set => set.sellable && set.gender !== 'F');
        if (!set) return;
        bindingIds = [set.id];
        clothing.clearVisit();
        clothing.setOwnership([], []);
        user.setUserInfo({ ...user.info, userId: 42 });
        user.setFigure(figure, 'M');
        furniData.floorItems = {
            ...furniData.floorItems,
            90001: {
                id: 90001,
                specialType: 23,
                className: 'clothing_review',
                localizedName: 'Review clothing',
                customParams: String(set.id),
            } as IFurnitureData,
        };
        // A deterministic room-object read; the actual renderer supplies the avatar preview.
        room.stage = {
            objects: {
                get: () => ({
                    getModelValue: (key: RoomObjectVariableEnum) =>
                        key === RoomObjectVariableEnum.FurnitureTypeId ? 90001 : 42,
                }),
            },
        } as unknown as RoomStage;
        clothing.open(7);
    };
    const fixture = () => {
        editor.setOwned(
            (figureData.data.setTypes ?? []).flatMap(type =>
                (type.sets ?? [])
                    .filter(set => set.sellable)
                    .slice(0, 10)
                    .map(set => set.id),
            ),
        );
        editor.setWardrobe([{ slotId: 1, figure, gender: 'M' }]);
        editor.setHotLooks([{ figure, gender: AvatarGenderType.Male }]);
        editor.setNfts([
            {
                id: 'fixture-avatar',
                tokenId: '123',
                contractKey: 'habbo-avatar',
                figure,
                gender: AvatarGenderType.Male,
            },
        ]);
        editor.setEffects([
            {
                id: 1,
                subType: 0,
                duration: 3600,
                inactiveCount: 2,
                secondsLeft: -1,
                isPermanent: false,
                receivedAt: Date.now(),
            },
        ]);
    };
    $effect(() => {
        untrack(fixture);
    });
    windows.show('avatarEditor');
</script>

<main class="fixed inset-0 bg-[#347b94]">
    <div class="flex gap-3 p-2 text-white">
        <button
            onclick={() => {
                windows.show('avatarEditor');
                fixture();
            }}>Reopen editor</button
        >
        <button
            onclick={() => {
                user.clubLevel = user.clubLevel === 2 ? 0 : 2;
            }}>Toggle club ({user.clubLevel})</button
        >
        <button
            onclick={() => {
                editor.setNfts([]);
                editor.setHotLooks([]);
                editor.setEffects([]);
            }}>Empty inventories</button
        >
        <button onclick={showClothing}>Review clothing binding</button>
        <button onclick={() => clothing.setOwnership(bindingIds, ['clothing_review'])}
            >Acknowledge binding</button
        >
        <button onclick={() => clothing.open(7)}>Use bound clothing</button>
        <output>{lastPacket}</output>
        {#if catalogNavigation.request}<output
                >Shop requested: {catalogNavigation.request.kind === 'pageName' ? catalogNavigation.request.pageName : catalogNavigation.request.kind}</output
            >{/if}
    </div>
    <ClothingView />
    {#if windows.isVisible('avatarEditor')}<AvatarEditorView />{/if}
</main>
