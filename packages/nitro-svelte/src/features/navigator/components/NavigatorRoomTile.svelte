<script lang="ts">
    import { roomEntry } from '#base/core/room/roomEntry.state.svelte';
    import Border from '#base/ui/Border.svelte';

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

<Border
    variant={10}
    tint="#ebe9df"
    class="relative h-[146px] w-[122px] shrink-0 overflow-hidden hover:brightness-105"
>
    <button
        type="button"
        class="block h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left"
        title={room.name}
        onclick={() => roomEntry.visit(room)}
    >
        <span
            class="absolute top-[6px] left-[7px] flex h-[108px] w-[108px] items-center justify-center overflow-hidden border border-black bg-black"
        >
            <img
                class="h-[106px] w-[106px] object-cover [image-rendering:pixelated]"
                src={thumbnailFailed
                    ? NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER
                    : thumbnailUrl}
                alt=""
                onerror={() => (thumbnailFailed = true)}
            />
        </span>
        <span
            class="absolute top-[116px] left-[3px] line-clamp-2 w-[95px] text-[11px] leading-[14px] font-bold text-[#333]"
            >{room.name}</span
        >
    </button>

    <span
        class="pointer-events-none absolute bottom-[35px] left-[8px] flex items-center gap-[3px]"
    >
        <NavigatorUserCount population={room.population} playersMax={room.playersMax} />
        {#if doorIcon}
            <span class="habbo-icon {doorIcon}"></span>
        {/if}
    </span>

    {#if badgeUrl && !badgeFailed}
        <span class="pointer-events-none absolute top-0 left-[4px] flex items-center">
            <img
                class="[image-rendering:pixelated]"
                src={badgeUrl}
                alt=""
                onerror={() => (badgeFailed = true)}
            />
        </span>
    {/if}

    <button
        type="button"
        class="absolute top-[120px] right-[5px] flex cursor-pointer items-center border-0 bg-transparent p-0 opacity-70 hover:opacity-100"
        aria-label={room.name}
        onclick={openInfo}
    >
        <span class="habbo-icon icon-navigator-info"></span>
    </button>
</Border>
