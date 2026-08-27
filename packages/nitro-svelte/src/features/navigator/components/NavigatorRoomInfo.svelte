<script lang="ts">
    import { NavigatorSearchFilterType, RoomTradeModeEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import { user } from '#base/core/user/user.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import { TimerBag } from '#base/lib/TimerBag';

    import { navigator } from '../navigator.state.svelte';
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
    const BUBBLE_WIDTH = 374;

    /** `NavigatorView.POPUP_HIDE_DELAY_MS` */
    const POPUP_HIDE_DELAY_MS = 4000;

    /** `RoomTradingLevelEnum.getLocalizationKey` — partial: the wire can carry anything */
    const TRADE_MODE_TEXTS: Partial<Record<number, [string, string]>> = {
        [RoomTradeModeEnum.RoomOwnerAndRights]: [
            'navigator.roomsettings.trade_not_with_Controller',
            'Owner and rights',
        ],
        [RoomTradeModeEnum.Everyone]: ['navigator.roomsettings.trade_allowed', 'Everyone'],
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
    const badgeUrl = $derived(room ? navigatorGroupBadgeUrl(room.groupBadgeCode) : undefined);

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
        navigator.requestRoomSettings(room.roomId);
    };
</script>

{#if room}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="bubble"
        style:left="{left}px"
        style:top="{top}px"
        style:z-index={windows.modalZIndex}
        onpointerenter={() => (hovered = true)}
        onpointerleave={() => {
            hovered = false;

            if (expired) navigator.closeInfoRoom();
        }}
    >
        <header class="head">
            <span class="thumb">
                <img
                    src={thumbnailFailed
                        ? NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER
                        : navigatorRoomThumbnailUrl(room)}
                    alt=""
                    onerror={() => (thumbnailFailed = true)}
                />
            </span>
            <span class="head-copy">
                <span class="name">{room.name}</span>
                {#if room.description.length}
                    <span class="description">{room.description}</span>
                {/if}
            </span>
            {#if badgeUrl && !badgeFailed}
                <img class="badge" src={badgeUrl} alt="" onerror={() => (badgeFailed = true)} />
            {/if}
        </header>

        {#if room.showOwner || room.groupName.length}
            <div class="people">
                {#if room.showOwner}
                    <span class="person">
                        <span class="habbo-icon icon-nav-owner"></span>
                        {room.ownerName}
                    </span>
                {/if}
                {#if room.groupName.length}
                    <span class="person">
                        <span class="habbo-icon icon-navigator-room-group"></span>
                        {room.groupName}
                    </span>
                {/if}
            </div>
        {/if}

        <div class="mid">
            <dl class="properties">
                <dt>{i18n.t('navigator.roompopup.property.trading', 'Trading')}</dt>
                <dd>{i18n.t(tradeText[0], tradeText[1])}</dd>
                <dt>{i18n.t('navigator.roompopup.property.ranking', 'Ranking')}</dt>
                <dd>{room.ranking}</dd>
                <dt>{i18n.t('navigator.roompopup.property.max_users', 'Max. visitors')}</dt>
                <dd>{room.playersMax}</dd>
            </dl>

            <div class="toggles">
                <button type="button" class="toggle" onclick={() => navigator.toggleFavourite(room.roomId)}>
                    <span
                        class="habbo-icon"
                        class:icon-nav-favourite-on={navigator.isFavourite(room.roomId)}
                        class:icon-nav-favourite-off={!navigator.isFavourite(room.roomId)}
                    ></span>
                    {i18n.t('navigator.room.popup.room.info.favorite', 'Favourite')}
                </button>
                <button type="button" class="toggle" onclick={() => navigator.toggleHomeRoom(room.roomId)}>
                    <span
                        class="habbo-icon"
                        class:icon-nav-home-on={navigator.homeRoomId === room.roomId}
                        class:icon-nav-home-off={navigator.homeRoomId !== room.roomId}
                    ></span>
                    {i18n.t('navigator.room.popup.room.info.home', 'Home room')}
                </button>
                {#if isOwner}
                    <button type="button" class="toggle" onclick={openSettings}>
                        <span class="habbo-icon icon-nav-room-settings"></span>
                        {i18n.t('navigator.room.popup.info.room.settings', 'Room settings')}
                    </button>
                {/if}
                {#if isModerator}
                    <button
                        type="button"
                        class="toggle"
                        onclick={() => navigator.toggleStaffPick(room.roomId, true)}
                    >
                        <span class="habbo-icon icon-nav-room-settings"></span>
                        {i18n.t('navigator.staffpick.add', 'Staff pick')}
                    </button>
                {/if}
            </div>
        </div>

        {#if room.tags.length}
            <div class="tags">
                {#each room.tags as tag (tag)}
                    <button type="button" class="tag" onclick={() => searchTag(tag)}>#{tag}</button>
                {/each}
            </div>
        {/if}

        {#if room.hasEvent}
            <div class="event">
                <span class="habbo-icon icon-nav-event"></span>
                <span class="event-copy">
                    <strong>{room.eventName}</strong>
                    <span>{room.eventDescription}</span>
                </span>
            </div>
        {/if}
    </div>
{/if}

<style>
    .bubble {
        position: absolute;
        display: flex;
        width: 374px;
        flex-direction: column;
        gap: 6px;
        padding: 8px;
        border: 1px solid rgb(0 0 0 / 0.45);
        border-radius: 6px;
        background: rgb(38 37 34 / 0.98);
        color: #ffffff;
        box-shadow: 0 6px 18px rgb(0 0 0 / 0.5);
        font-size: 11px;
        pointer-events: auto;
        /* the anchor names the row's vertical centre, so the bubble hangs off it */
        transform: translateY(-50%);
    }

    .head {
        display: flex;
        align-items: flex-start;
        gap: 8px;
    }

    .thumb {
        display: flex;
        width: 112px;
        height: 84px;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        border-radius: 3px;
        background: rgb(0 0 0 / 0.35);
        overflow: hidden;
    }

    .thumb img {
        max-width: 100%;
        max-height: 100%;
        image-rendering: pixelated;
    }

    .head-copy {
        display: flex;
        min-width: 0;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 3px;
    }

    .name {
        font-size: 13px;
        font-weight: 700;
        overflow-wrap: anywhere;
    }

    .description {
        color: rgb(255 255 255 / 0.7);
        overflow-wrap: anywhere;
    }

    .badge {
        flex: 0 0 auto;
        image-rendering: pixelated;
    }

    .people {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        color: rgb(255 255 255 / 0.8);
    }

    .person {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .mid {
        display: flex;
        gap: 12px;
    }

    .properties {
        display: grid;
        margin: 0;
        flex: 1 1 auto;
        grid-template-columns: auto 1fr;
        gap: 2px 8px;
    }

    .properties dt {
        color: rgb(255 255 255 / 0.55);
    }

    .properties dd {
        margin: 0;
    }

    .toggles {
        display: flex;
        width: 150px;
        flex: 0 0 auto;
        flex-direction: column;
        gap: 2px;
    }

    .toggle {
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 2px 4px;
        border: 0;
        border-radius: 3px;
        background: rgb(255 255 255 / 0.08);
        color: #ffffff;
        cursor: pointer;
        font-size: 11px;
        text-align: left;
    }

    .toggle:hover {
        background: rgb(255 255 255 / 0.18);
    }

    .tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
    }

    .tag {
        padding: 1px 6px;
        border: 0;
        border-radius: 9999px;
        background: rgb(255 255 255 / 0.12);
        color: rgb(255 255 255 / 0.85);
        cursor: pointer;
        font-size: 10px;
    }

    .tag:hover {
        background: rgb(255 255 255 / 0.24);
    }

    .event {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        padding: 5px 6px;
        border-radius: 3px;
        background: #f1a700;
        color: #000000;
    }

    .event-copy {
        display: flex;
        min-width: 0;
        flex-direction: column;
        overflow-wrap: anywhere;
    }
</style>
