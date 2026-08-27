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

<div class="row" class:tinted={index % 2 === 0}>
    <button type="button" class="enter" title={room.name} onclick={() => roomEntry.visit(room)}>
        <NavigatorUserCount population={room.population} playersMax={room.playersMax} />
        <span class="name">{room.name}</span>
        {#if doorIcon}
            <span class="habbo-icon {doorIcon}"></span>
        {/if}
        {#if room.groupBadgeCode.length}
            <span class="habbo-icon icon-navigator-room-group"></span>
        {/if}
    </button>
    <button type="button" class="info" aria-label={room.name} onclick={openInfo}>
        <span class="habbo-icon icon-navigator-info"></span>
    </button>
</div>

<style>
    .row {
        display: flex;
        align-items: center;
        gap: 4px;
        height: 20px;
        padding: 0 4px;
        border-radius: 2px;
    }

    .row.tinted {
        background: rgb(255 255 255 / 0.06);
    }

    .row:hover {
        background: rgb(255 255 255 / 0.14);
    }

    .enter {
        display: flex;
        min-width: 0;
        flex: 1 1 auto;
        align-items: center;
        gap: 4px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        text-align: left;
    }

    .name {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        color: #ffffff;
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .info {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        padding: 0 2px;
        border: 0;
        background: transparent;
        cursor: pointer;
        opacity: 0.55;
    }

    .info:hover {
        opacity: 1;
    }
</style>
