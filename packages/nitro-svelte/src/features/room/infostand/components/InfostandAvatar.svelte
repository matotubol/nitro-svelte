<script lang="ts">
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';

    import type { RoomUnit } from '../../roomUnits.state.svelte';

    const {
        unit,
        backstage = false,
        hidden = false,
    }: { unit: RoomUnit; backstage?: boolean; hidden?: boolean } = $props();
</script>

<Border variant={0} tint="#666666" class="h-[130px] w-[67px] shrink-0 overflow-hidden">
    {#if backstage}
        <img
            class="pixel-art absolute inset-0 size-full"
            src="/assets/flash/infostand/bot_background.png"
            alt=""
        />
    {/if}
    {#if !hidden}
        <div class="absolute inset-[2px] grid place-items-center">
            <AvatarImage
                figure={unit.figure}
                gender={unit.gender}
                direction={4}
                offsetY={0}
                frame={{ width: 65, height: 126 }}
            />
        </div>
    {/if}
</Border>
