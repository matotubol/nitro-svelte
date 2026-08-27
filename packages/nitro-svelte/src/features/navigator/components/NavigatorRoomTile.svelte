<script lang="ts">
    import { roomEntry } from '#base/core/room/roomEntry.state.svelte';

    import { navigator } from '../navigator.state.svelte';
    import type { NavigatorRoom } from '../navigatorRoom';
    import {
        NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER,
        navigatorDoorModeIcon,
        navigatorGroupBadgeUrl,
        navigatorRoomThumbnailUrl,
    } from '../navigatorRoom';
    import NavigatorUserCount from './NavigatorUserCount.svelte';

    /** `navigator_entry_tile` — the thumbnail card. */
    type Props = {
        room: NavigatorRoom;
    };

    const { room }: Props = $props();

    const doorIcon = $derived(navigatorDoorModeIcon(room.doorMode));
    const badgeUrl = $derived(navigatorGroupBadgeUrl(room.groupBadgeCode));
    const thumbnailUrl = $derived(navigatorRoomThumbnailUrl(room));

    // a hotel that configures a thumbnail endpoint still has rooms with no picture
    let thumbnailFailed = $state(false);
    let badgeFailed = $state(false);

    /** the tile variant drops the bubble lower, as `onTileGoToRoomMouseOver` does */
    const openInfo = (event: MouseEvent) => {
        event.stopPropagation();

        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();

        navigator.toggleInfoRoom(room, {
            x: rect.right - 6,
            y: rect.top + rect.height / 2 + 56,
        });
    };
</script>

<div class="tile">
    <button type="button" class="enter" title={room.name} onclick={() => roomEntry.visit(room)}>
        <span class="thumb">
            <img
                src={thumbnailFailed ? NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER : thumbnailUrl}
                alt=""
                onerror={() => (thumbnailFailed = true)}
            />
        </span>
        <span class="name">{room.name}</span>
    </button>

    <span class="overlay top">
        <NavigatorUserCount population={room.population} playersMax={room.playersMax} />
        {#if doorIcon}
            <span class="habbo-icon {doorIcon}"></span>
        {/if}
    </span>

    {#if badgeUrl && !badgeFailed}
        <span class="overlay badge">
            <img src={badgeUrl} alt="" onerror={() => (badgeFailed = true)} />
        </span>
    {/if}

    <button type="button" class="info" aria-label={room.name} onclick={openInfo}>
        <span class="habbo-icon icon-navigator-info"></span>
    </button>
</div>

<style>
    .tile {
        position: relative;
        width: 110px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 4px;
        background: rgb(255 255 255 / 0.08);
        overflow: hidden;
    }

    .tile:hover {
        background: rgb(255 255 255 / 0.16);
    }

    .enter {
        display: block;
        width: 100%;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        text-align: left;
    }

    .thumb {
        display: flex;
        height: 74px;
        align-items: center;
        justify-content: center;
        background: rgb(0 0 0 / 0.3);
        overflow: hidden;
    }

    .thumb img {
        max-width: 100%;
        max-height: 100%;
        image-rendering: pixelated;
    }

    .name {
        display: block;
        padding: 3px 4px;
        overflow: hidden;
        color: #ffffff;
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .overlay {
        position: absolute;
        display: flex;
        align-items: center;
        gap: 3px;
        pointer-events: none;
    }

    .overlay.top {
        top: 3px;
        left: 3px;
    }

    .overlay.badge {
        top: 3px;
        right: 3px;
    }

    .overlay.badge img {
        image-rendering: pixelated;
    }

    .info {
        position: absolute;
        right: 2px;
        bottom: 2px;
        display: flex;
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
