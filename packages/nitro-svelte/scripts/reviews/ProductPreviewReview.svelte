<script lang="ts">
    import { AvatarGenderType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { figureData } from '../../src/runtime/assets/figureData.state.svelte';
    import { catalogPreviewContent } from '../../src/features/catalog/catalogPreview';
    import ProductRoomPreview from '../../src/ui/room/ProductRoomPreview.svelte';
    import Theme from '../../src/ui/Theme.svelte';
    const figure = 'hd-180-1.ch-210-66.lg-270-82.sh-290-80.hr-100-61';
    const floor =
        Object.values(furniData.floorItems).find(
            item => item.className === 'club_sofa',
        ) ?? Object.values(furniData.floorItems)[0];
    const wall = Object.values(furniData.wallItems).find(
        item =>
            item.className !== 'floor' &&
            item.className !== 'wallpaper' &&
            item.className !== 'landscape',
    )!;
    const clothing = Object.values(furniData.floorItems).find(
        item => Number(item.specialType) === 23,
    )!;
    const clothing2 = Object.values(furniData.floorItems).filter(
        item => Number(item.specialType) === 23,
    )[10]!;
    let selected = $state('floor');
    let visible = $state(true);
    const content = $derived.by(() => {
        if (selected === 'effect')
            return { kind: 'avatar' as const, figure, gender: 'M', effectId: 1 };
        const item =
            selected === 'wall'
                ? wall
                : selected === 'clothing'
                  ? clothing
                  : selected === 'clothing2'
                    ? clothing2
                    : floor;
        return catalogPreviewContent(
            {
                productType:
                    selected === 'wall'
                        ? FurnitureTypeEnum.Wall
                        : FurnitureTypeEnum.Floor,
                classId: item.id,
                extraParam: '',
                productCount: 1,
                name: item.localizedName,
                furnitureData: item,
                isUnique: false,
                uniqueSize: 0,
                uniqueLeft: 0,
            },
            figure,
            AvatarGenderType.Male,
            figureData.data,
        )!;
    });
</script>

<Theme skins={{ button: 5 }}>
    <main class="p-8">
        <p>Live renderer fixture. Preview actions send no packets.</p>
        <div class="my-4 flex gap-4">
            {#each ['floor', 'wall', 'clothing', 'clothing2', 'effect'] as name}<button
                    onclick={() => (selected = name)}>{name}</button
                >{/each}
            <button onclick={() => (visible = !visible)}>Toggle preview</button>
        </div>
        <div class="h-[240px] w-[360px] resize overflow-hidden bg-black text-white">
            {#if visible}<ProductRoomPreview {content} label={selected} />{/if}
        </div>
    </main>
</Theme>
