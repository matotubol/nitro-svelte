<script lang="ts">
    import type { RoomUnit } from '#base/core/room/roomUnits.state.svelte';
    import AvatarImage from '#base/ui/AvatarImage.svelte';

    type Props = {
        unit: RoomUnit;
    };

    const { unit }: Props = $props();
</script>

<div class="flex w-48 gap-2 text-xs">
    <div
        class="flex max-h-32 w-16 shrink-0 items-center justify-center overflow-hidden"
    >
        <AvatarImage figure={unit.figure} gender={unit.gender} direction={4} />
    </div>
    {#if unit.motto}
        <p class="min-w-0 flex-1 break-words text-white/70">{unit.motto}</p>
    {/if}
</div>
