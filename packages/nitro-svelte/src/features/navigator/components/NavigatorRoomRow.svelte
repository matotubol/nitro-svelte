<script lang="ts">
    import { roomEntry } from '#base/core/room/roomEntry.state.svelte';

    import { navigator } from '../navigator.state.svelte';
    import type { NavigatorRoom } from '../navigatorRoom';
    import { navigatorDoorModeIcon } from '../navigatorRoom';
    import NavigatorUserCount from './NavigatorUserCount.svelte';

    /** `navigator_entry_row_container` — the one-line result. */
    type Props = {
        room: NavigatorRoom;
        /** the first row of a category is the tinted one (`getModulatedBackgroundColor`) */
        index: number;
    };

    const { room, index }: Props = $props();

    const doorIcon = $derived(navigatorDoorModeIcon(room.doorMode));

    /*
     * `RoomEntryElementFactory` opens the bubble 20px right of the row and vertically
     * centred on the button it was clicked from. A DOM rect, not room geometry.
     */
    const openInfo = (event: MouseEvent) => {
        event.stopPropagation();

        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();

        navigator.toggleInfoRoom(room, {
            x: rect.right + 20,
            y: rect.top + rect.height / 2,
        });
    };
</script>

<div
    class={[
        'flex h-[22px] shrink-0 items-center gap-1 rounded-sm px-1 hover:bg-[#cde8f0]',
        index % 2 === 0 && 'bg-[#eceae0]',
    ]}
>
    <button
        type="button"
        class="flex min-w-0 flex-1 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-left"
        title={room.name}
        onclick={() => roomEntry.visit(room)}
    >
        <NavigatorUserCount population={room.population} playersMax={room.playersMax} />
        <span class="min-w-0 flex-1 truncate text-[11px] text-[#333]">{room.name}</span>
        {#if doorIcon}
            <span class="habbo-icon {doorIcon}"></span>
        {/if}
        {#if room.groupBadgeCode.length}
            <span class="habbo-icon icon-navigator-room-group"></span>
        {/if}
    </button>
    <button
        type="button"
        class="flex shrink-0 cursor-pointer items-center border-0 bg-transparent px-0.5 opacity-70 hover:opacity-100"
        aria-label={room.name}
        onclick={openInfo}
    >
        <span class="habbo-icon icon-navigator-info"></span>
    </button>
</div>
