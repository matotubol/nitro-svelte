<script lang="ts">
    import { RoomObjectCategoryEnum, type IFurnitureData } from '@nitrodevco/nitro-api';
    import { renderFurnitureSnapshot } from '#base/runtime/stage/furnitureSnapshot';

    const {
        wrap,
        extras,
        alt = '',
        icon = false,
    }: {
        wrap: IFurnitureData;
        extras: number;
        alt?: string;
        icon?: boolean;
    } = $props();
    const image = $derived(
        renderFurnitureSnapshot({
            type: wrap.className,
            category: RoomObjectCategoryEnum.Floor,
            value: String(wrap.colorIndex),
            extras,
            direction: 180,
            state: 0,
            scale: icon ? 1 : 64,
        }),
    );
</script>

{#await image then wrapped}
    {#if wrapped}<img
            class="pixel-art max-h-full max-w-full object-contain"
            src={wrapped.url}
            {alt}
        />{/if}
{:catch}
    <span>{alt}</span>
{/await}
