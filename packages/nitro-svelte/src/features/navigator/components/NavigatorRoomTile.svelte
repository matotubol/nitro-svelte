<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { roomEntry } from '#base/features/room/api';
    import Border from '#base/ui/surfaces/Border.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { NAVIGATOR_SKIN } from '../navigatorSkin';
    import { navigatorInfoAnchor } from '../navigatorInfoAnchor';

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
</script>

<Border
    variant={10}
    tint="#ebe9df"
    class="relative h-[146px] w-[122px] shrink-0 overflow-hidden"
>
    <RegionButton
        type="button"
        class="block h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left"
        title={room.name}
        onclick={() => roomEntry.visit(room)}
        onpointerenter={event =>
            navigator.previewInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement, 'tile'),
            )}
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
            class="absolute top-[116px] left-0 w-[100px] px-1.5 pt-0.5 {NAVIGATOR_SKIN.tileName}"
        >
            <FlashLabel
                text={room.name}
                textStyle="u_bold"
                onloadfont={loadFlashFont}
                size={10}
                wrap={12}
                maxLines={2}
            />
        </span>
    </RegionButton>

    <span class="pointer-events-none absolute top-[93px] left-10">
        <NavigatorUserCount population={room.population} playersMax={room.playersMax} />
    </span>

    {#if doorIcon}
        <span
            class="habbo-icon {doorIcon} pointer-events-none absolute top-24 left-[92px]"
        ></span>
    {/if}

    {#if badgeUrl && !badgeFailed}
        <span
            class="pointer-events-none absolute -top-[3px] left-1 flex h-[61px] w-[50px] items-center justify-center"
        >
            <img
                class="[image-rendering:pixelated]"
                src={badgeUrl}
                alt=""
                onerror={() => (badgeFailed = true)}
            />
        </span>
    {/if}

    <RegionButton
        type="button"
        class="absolute top-[120px] left-[98px] flex size-[18px] cursor-pointer items-center border-0 bg-transparent p-0"
        aria-label={`Room info: ${room.name}`}
        onclick={event =>
            navigator.toggleInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement),
            )}
        onpointerenter={event =>
            navigator.previewInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement),
            )}
        onfocus={event =>
            navigator.previewInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement),
            )}
    >
        <span class="habbo-icon icon-navigator-info"></span>
    </RegionButton>
</Border>
