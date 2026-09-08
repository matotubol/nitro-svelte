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
    import { gridCapacity } from '#base/lib/gridCapacity.svelte';

    const { availableWidth }: { availableWidth: number } = $props();
    let sizingGrid = $state<HTMLElement>();
    const capacity = gridCapacity(() => sizingGrid);
    const page = $derived(
        friendBarEntries(
            capacity.columns,
            friends.onlineFriends.length,
            friendBar.start,
        ),
    );
    const visibleFriends = $derived(
        friends.onlineFriends.slice(page.start, page.start + page.count),
    );
</script>

<!-- CSS auto-fill decides how many complete source-width tabs fit. This invisible
     sizing grid does not enter the animated track's intrinsic width. -->
<div
    bind:this={sizingGrid}
    aria-hidden="true"
    class="pointer-events-none invisible absolute box-border grid grid-cols-[repeat(auto-fill,var(--friend-tab-width))] gap-[3px] pr-[11px] pl-[8px]"
    style:width="{availableWidth}px"
    style:--friend-tab-width="{friendBarLayout.tabWidth}px"
></div>

<div
    class="relative flex h-[43px] shrink-0 items-end gap-[3px] pb-[3px]"
    aria-label={i18n.t('friendbar.title', 'Online friends')}
>
    {#if page.paging}
        <RegionButton
            interaction="browse"
            class="grid shrink-0 place-items-center"
            style={`width:${friendBarLayout.arrows.left.width}px;height:${friendBarLayout.arrows.left.height}px`}
            aria-label="Previous friends"
            disabled={!page.previous}
            onclick={() => friendBar.page(Math.max(0, page.start - page.slots))}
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
            <span class="icon-friendbar-page-left relative" aria-hidden="true"></span>
        </RegionButton>
    {/if}
    {#each visibleFriends as friend (friend.playerId)}
        <FriendBarTab {friend} tabKey={`friend-${friend.playerId}`} />
    {/each}
    {#each Array.from({ length: page.placeholders }, (_, index) => index) as index (`find-${page.start + page.count + index}`)}
        <FriendBarTab tabKey={`find-${page.start + page.count + index}`} />
    {/each}
    {#if page.paging}
        <RegionButton
            interaction="browse"
            class="grid shrink-0 place-items-center"
            style={`width:${friendBarLayout.arrows.right.width}px;height:${friendBarLayout.arrows.right.height}px`}
            aria-label="Next friends"
            disabled={!page.next}
            onclick={() => friendBar.page(page.start + page.slots)}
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
            <span class="icon-friendbar-page-right relative" aria-hidden="true"></span>
        </RegionButton>
    {/if}
</div>
