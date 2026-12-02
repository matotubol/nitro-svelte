<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import {
        NavigatorSearchFilterType,
        RoomTradeModeEnum,
    } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import { openGroup } from '#base/features/groups/api';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import Bubble from '#base/ui/surfaces/Bubble.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { NAVIGATOR_SKIN } from '../navigatorSkin';

    import { TimerBag } from '#base/lib/TimerBag';

    import { roomSettings } from '../settings/roomSettings.state.svelte';
    import { navigator } from '../navigator.state.svelte';
    import { navigatorLayout } from '../layouts/navigatorLayout';
    import {
        NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER,
        navigatorGroupBadgeUrl,
        navigatorRoomThumbnailUrl,
    } from '../navigatorRoom';

    /*
     * `RoomInfoPopup` — the bubble that hangs off a result entry: thumbnail beside the
     * name and description, then owner/group, then the room's properties beside the
     * per-player toggles, then the tags and the room ad.
     */

    /** The bubble is 374 wide; it never hangs off the right edge of the viewport. */
    const BUBBLE_WIDTH = navigatorLayout.roomInfo.width;

    /** `NavigatorView.POPUP_HIDE_DELAY_MS` */
    const POPUP_HIDE_DELAY_MS = 4000;

    /** `RoomTradingLevelEnum.getLocalizationKey` — partial: the wire can carry anything */
    const TRADE_MODE_TEXTS: Partial<Record<number, [string, string]>> = {
        [RoomTradeModeEnum.RoomOwnerAndRights]: [
            'navigator.roomsettings.trade_not_with_Controller',
            'Owner and rights',
        ],
        [RoomTradeModeEnum.Everyone]: [
            'navigator.roomsettings.trade_allowed',
            'Everyone',
        ],
    };

    const TRADE_MODE_DEFAULT: [string, string] = [
        'navigator.roomsettings.trade_not_allowed',
        'Not allowed',
    ];

    const timers = new TimerBag();

    const room = $derived(navigator.infoRoom);
    const anchor = $derived(navigator.infoAnchor);
    const isOwner = $derived(room?.ownerId === user.userId);
    // `SecurityLevel.MODERATOR` — staff picks are a moderator affordance
    const isModerator = $derived(user.securityLevel >= 2);
    const badgeUrl = $derived(
        room ? navigatorGroupBadgeUrl(room.groupBadgeCode) : undefined,
    );

    let hovered = false;
    let expired = false;
    let thumbnailFailed = $state(false);
    let badgeFailed = $state(false);
    /*
     * `showAt` drops the bubble at the anchor and keeps it on screen. Measured when the
     * bubble opens rather than derived: the viewport width is not reactive, and reading
     * it at module scope would run before there is a window at all.
     */
    let left = $state(12);

    /*
     * `NavigatorView.update` counts the bubble down from four seconds and drops it the
     * moment the pointer is not inside it any more. Keyed on the anchor: every open hands
     * over a fresh one, which is what restarts the countdown.
     */
    $effect(() => {
        if (!anchor) return;

        hovered = false;
        expired = false;
        thumbnailFailed = false;
        badgeFailed = false;
        left = Math.max(4, Math.min(anchor.x, window.innerWidth - BUBBLE_WIDTH - 4));

        const id = timers.timeout(() => {
            if (hovered) {
                expired = true;

                return;
            }

            navigator.closeInfoRoom();
        }, POPUP_HIDE_DELAY_MS);

        return () => timers.clearTimeout(id);
    });

    const top = $derived(anchor ? anchor.y : 120);

    const tradeText = $derived(
        (room ? TRADE_MODE_TEXTS[room.tradeMode] : undefined) ?? TRADE_MODE_DEFAULT,
    );

    const searchTag = (tag: string) => {
        navigator.closeInfoRoom();
        navigator.searchWithFilter(NavigatorSearchFilterType.Tag, tag);
    };

    const openSettings = () => {
        if (!room) return;

        navigator.closeInfoRoom();
        roomSettings.requestRoomSettings(room.roomId);
    };
</script>

{#if room}
    <Bubble
        role="region"
        aria-label={i18n.t('navigator.room.info.popup.title', 'Room information')}
        class="pointer-events-auto absolute flex translate-y-[round(to-zero,-50%,1px)] flex-col gap-[3px] px-[14px] py-[14px] {NAVIGATOR_SKIN.text}"
        style={`left: ${Math.round(left)}px; top: ${Math.round(top)}px; width: ${BUBBLE_WIDTH}px; z-index: ${windows.modalZIndex}`}
        onpointerenter={() => (hovered = true)}
        onpointerleave={() => {
            hovered = false;

            if (expired) navigator.closeInfoRoom();
        }}
    >
        <Border variant={2} class="flex min-h-[125px] items-start px-[7px] py-1.5">
            <span
                class="relative flex size-[112px] shrink-0 items-center justify-center overflow-hidden"
            >
                <img
                    class="pixel-art size-full object-cover"
                    src={thumbnailFailed
                        ? NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER
                        : navigatorRoomThumbnailUrl(room)}
                    alt=""
                    onerror={() => (thumbnailFailed = true)}
                />
            </span>
            <span class="flex min-w-0 flex-1 flex-col pl-[5px]">
                <span class="text-style-u-bold min-h-[33px]">
                    <FlashLabel
                        text={room.name}
                        textStyle="u_bold"
                        onloadfont={loadFlashFont}
                        wrap={16}
                        maxLines={2}
                    />
                </span>
                {#if room.description.length}
                    <FlashLabel
                        text={room.description}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        wrap={16}
                        maxLines={5}
                    />
                {/if}
            </span>
            {#if badgeUrl && !badgeFailed}
                <img
                    class="pixel-art absolute top-1.5 left-[7px]"
                    src={badgeUrl}
                    alt=""
                    onerror={() => (badgeFailed = true)}
                />
            {/if}
        </Border>

        {#if room.showOwner || room.groupName.length}
            <div
                class="text-style-u-bold flex min-h-[30px] items-start gap-3 px-[5px] pt-[3px]"
            >
                {#if room.showOwner}
                    <span
                        class="inline-flex min-w-0 flex-1 items-start gap-1 break-words"
                    >
                        <span class="habbo-icon icon-nav-owner"></span>
                        <FlashLabel
                            text={room.ownerName}
                            textStyle="u_bold"
                            onloadfont={loadFlashFont}
                            class="min-w-0 flex-1"
                            wrap={16}
                            maxLines={2}
                        />
                    </span>
                {/if}
                {#if room.groupId > 0 && room.groupName.length}
                    <button
                        type="button"
                        class="inline-flex min-w-0 flex-1 cursor-pointer items-start gap-1 text-left break-words hover:underline"
                        onclick={() => {
                            openGroup(room.groupId);
                            navigator.closeInfoRoom();
                        }}
                    >
                        <span class="habbo-icon icon-navigator-room-group"></span>
                        <FlashLabel
                            text={room.groupName}
                            textStyle="u_bold"
                            onloadfont={loadFlashFont}
                            class="min-w-0 flex-1"
                            wrap={16}
                            maxLines={2}
                        />
                    </button>
                {/if}
            </div>
        {/if}

        <div class="grid grid-cols-2 gap-1">
            <dl
                class="m-0 grid grid-cols-[auto_1fr] content-start gap-x-2 gap-y-1 py-0.5"
            >
                <dt>{i18n.t('navigator.roompopup.property.trading', 'Trading')}</dt>
                <dd class="m-0">{i18n.t(tradeText[0], tradeText[1])}</dd>
                <dt>{i18n.t('navigator.roompopup.property.ranking', 'Ranking')}</dt>
                <dd class="m-0">{room.ranking}</dd>
                <dt>
                    {i18n.t('navigator.roompopup.property.max_users', 'Max. visitors')}
                </dt>
                <dd class="m-0">{room.playersMax}</dd>
            </dl>

            <div class="flex flex-col">
                <RegionButton
                    type="button"
                    interaction="underline"
                    class="flex min-h-5 cursor-pointer items-center gap-[5px] text-left"
                    onclick={() => navigator.toggleFavourite(room.roomId)}
                >
                    <span
                        class="habbo-icon"
                        class:icon-nav-favourite-on={navigator.isFavourite(room.roomId)}
                        class:icon-nav-favourite-off={!navigator.isFavourite(
                            room.roomId,
                        )}
                    ></span>
                    {i18n.t('navigator.room.popup.room.info.favorite', 'Favourite')}
                </RegionButton>
                <RegionButton
                    type="button"
                    interaction="underline"
                    class="flex min-h-5 cursor-pointer items-center gap-[5px] text-left"
                    onclick={() => navigator.toggleHomeRoom(room.roomId)}
                >
                    <span
                        class="habbo-icon"
                        class:icon-nav-home-on={navigator.homeRoomId === room.roomId}
                        class:icon-nav-home-off={navigator.homeRoomId !== room.roomId}
                    ></span>
                    {i18n.t('navigator.room.popup.room.info.home', 'Home room')}
                </RegionButton>
                {#if isOwner}
                    <RegionButton
                        type="button"
                        interaction="underline"
                        class="flex min-h-5 cursor-pointer items-center gap-[5px] text-left"
                        onclick={openSettings}
                    >
                        <span class="habbo-icon icon-nav-room-settings"></span>
                        {i18n.t(
                            'navigator.room.popup.info.room.settings',
                            'Room settings',
                        )}
                    </RegionButton>
                {/if}
                {#if isModerator}
                    <RegionButton
                        type="button"
                        interaction="underline"
                        class="flex min-h-5 cursor-pointer items-center gap-[5px] text-left"
                        onclick={() => navigator.toggleStaffPick(room.roomId, true)}
                    >
                        <span class="habbo-icon icon-nav-room-settings"></span>
                        {i18n.t('navigator.staffpick.add', 'Staff pick')}
                    </RegionButton>
                {/if}
            </div>
        </div>

        {#if room.tags.length}
            <div class="flex min-h-[23px] flex-wrap gap-1">
                {#each room.tags as tag (tag)}
                    <RegionButton
                        type="button"
                        interaction="underline"
                        class="cursor-pointer text-left"
                        onclick={() => searchTag(tag)}>{tag}</RegionButton
                    >
                {/each}
            </div>
        {/if}

        {#if room.hasEvent}
            <Border
                variant={3}
                tint="#f1a700"
                blend={0.7}
                class="text-style-u-bold mx-[7px] flex min-h-[55px] items-start gap-1.5 px-1.5 py-[3px] text-white"
            >
                <span class="habbo-icon icon-nav-event"></span>
                <span class="flex min-w-0 flex-col break-words">
                    <strong
                        ><FlashLabel
                            text={room.eventName}
                            textStyle="u_bold"
                            onloadfont={loadFlashFont}
                            color={0xffffff}
                            truncate
                        /></strong
                    >
                    <FlashLabel
                        text={room.eventDescription}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        color={0xffffff}
                        wrap={15}
                    />
                </span>
            </Border>
        {/if}
    </Bubble>
{/if}
