<script lang="ts">
    import { PetType, RoomGeometryScaleType } from '@nitrodevco/nitro-api';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import { renderPetSnapshot } from '#base/runtime/stage/petSnapshot';
    import { petPosture, type InventoryUnit } from '../inventoryUnits.state.svelte';
    const { unit, thumbnail = false }: { unit: InventoryUnit; thumbnail?: boolean } =
        $props();
    const image = $derived.by(() => {
        if (unit.kind !== 'pet') return undefined;
        const horse = unit.typeId === PetType.HORSE;
        const plant = unit.typeId === PetType.MONSTERPLANT;
        const small =
            horse ||
            plant ||
            unit.typeId === PetType.GNOME ||
            unit.typeId === PetType.LEPRECHAUN;
        return renderPetSnapshot(unit.figure, {
            direction: plant || (thumbnail && horse) ? 90 : thumbnail ? 135 : 180,
            scale:
                thumbnail && small
                    ? RoomGeometryScaleType.ZoomedOut
                    : RoomGeometryScaleType.ZoomedIn,
            headOnly: thumbnail && !small && unit.typeId !== PetType.COW,
            posture: petPosture(unit),
        }).catch(() => undefined);
    });
</script>

<span class="pointer-events-none grid size-full place-content-center overflow-hidden">
    {#if unit.kind === 'bot'}
        <AvatarImage
            figure={unit.figure}
            gender={unit.gender}
            headOnly={thumbnail}
            direction={thumbnail ? 3 : 4}
            offsetY={0}
        />
    {:else if image}
        {#await image then snapshot}
            {#if snapshot}<img
                    src={snapshot.url}
                    alt=""
                    class="pixel-art max-w-none"
                />{/if}
        {/await}
    {/if}
</span>
