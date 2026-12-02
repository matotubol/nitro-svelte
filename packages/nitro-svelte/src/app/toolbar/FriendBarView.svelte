<script lang="ts">
    import { friends } from '#base/features/friends/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { FRIEND_BAR_SKIN } from './friendBarSkin';
    import { friendBarLayout } from './friendBarLayout.generated';
    import FriendBarTab from './FriendBarTab.svelte';
    import { friendBar } from './friendBar.state.svelte';
    import { friendBarEntries } from './friendBarEntries';
    import { barLayout } from './toolbarLayout.generated';

    const { availableWidth }: { availableWidth: number } = $props();
    const capacity = $derived(
        Math.max(
            0,
            Math.trunc(
                (availableWidth - barLayout.friendTools.width - 16) /
                    (friendBarLayout.tabWidth + barLayout.friendSpacing),
            ),
        ),
    );
    const page = $derived(
        friendBarEntries(capacity, friends.onlineFriends.length, friendBar.start),
    );
    const visibleFriends = $derived(
        friends.onlineFriends.slice(page.start, page.start + page.count),
    );
</script>

<div
    class="relative flex shrink-0 items-start"
    aria-label={i18n.t('friendbar.title', 'Online friends')}
>
    {#if page.paging}
        <RegionButton
            interaction="browse"
            class="shrink-0"
            style={`margin-top:${friendBarLayout.arrows.left.y}px;width:${friendBarLayout.arrows.left.width}px;height:${friendBarLayout.arrows.left.height}px`}
            aria-label="Previous friends"
            disabled={!page.previous}
            onpointerdown={e => {
                if (e.button === 0)
                    friendBar.page(Math.max(0, page.start - page.slots));
            }}
            onclick={e => {
                if (e.detail === 0)
                    friendBar.page(Math.max(0, page.start - page.slots));
            }}
        >
            <span
                class="pointer-events-none absolute top-[4px] left-0 h-[31px] w-[29px] -scale-x-100"
                ><NineSlice
                    image="url('/assets/flash/friends/browse-background.png')"
                    slice="0 fill"
                    width="0"
                    tint={FRIEND_BAR_SKIN.browseTint}
                /></span
            >
            <span
                class="icon-friendbar-page-left absolute top-[15px] left-[12px]"
                aria-hidden="true"
            ></span>
        </RegionButton>
    {/if}
    <div
        class="flex"
        style:gap={barLayout.friendSpacing + 'px'}
        style:margin-top={barLayout.friendList.y + 'px'}
    >
        {#each visibleFriends as friend (friend.playerId)}
            <FriendBarTab {friend} tabKey={`friend-${friend.playerId}`} />
        {/each}
        {#each Array.from({ length: page.placeholders }, (_, index) => index) as index (`find-${page.start + page.count + index}`)}
            <FriendBarTab tabKey={`find-${page.start + page.count + index}`} />
        {/each}
    </div>
    {#if page.paging}
        <RegionButton
            interaction="browse"
            class="shrink-0"
            style={`margin-top:${friendBarLayout.arrows.right.y}px;width:${friendBarLayout.arrows.right.width}px;height:${friendBarLayout.arrows.right.height}px`}
            aria-label="Next friends"
            disabled={!page.next}
            onpointerdown={e => {
                if (e.button === 0) friendBar.page(page.start + page.slots);
            }}
            onclick={e => {
                if (e.detail === 0) friendBar.page(page.start + page.slots);
            }}
        >
            <span
                class="pointer-events-none absolute top-[5px] left-0 h-[31px] w-[29px]"
                ><NineSlice
                    image="url('/assets/flash/friends/browse-background.png')"
                    slice="0 fill"
                    width="0"
                    tint={FRIEND_BAR_SKIN.browseTint}
                /></span
            >
            <span
                class="icon-friendbar-page-right absolute top-[15px] left-[11px]"
                aria-hidden="true"
            ></span>
        </RegionButton>
    {/if}
</div>
