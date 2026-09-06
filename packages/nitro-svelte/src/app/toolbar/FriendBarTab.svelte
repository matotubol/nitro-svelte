<script lang="ts">
    import {
        friends,
        type FriendSummary,
    } from '#base/core/friends/friends.state.svelte';
    import { i18n } from '#base/core/i18n.state.svelte';
    import { onDismiss } from '#base/lib/onDismiss.svelte';
    import { FRIEND_BAR_SKIN } from './friendBarSkin';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Layout from '#base/ui/layout/Layout.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import Theme from '#base/ui/Theme.svelte';
    import { friendBar } from './friendBar.state.svelte';
    import { friendBarLayout as layout } from './friendBarLayout.generated';

    const { friend, tabKey }: { friend?: FriendSummary; tabKey: string } = $props();
    const selected = $derived(friendBar.selected === tabKey);
    const skin = $derived(friend ? FRIEND_BAR_SKIN.friend : FRIEND_BAR_SKIN.find);
    const height = $derived(
        selected
            ? friend
                ? layout.friendHeader.height + layout.controls.height
                : layout.find.height
            : layout.tabHeight,
    );
    let element = $state<HTMLElement>();
    let trigger = $state<HTMLButtonElement>();
    $effect(() => {
        const key = tabKey;
        return () => {
            if (friendBar.selected === key) friendBar.close();
        };
    });
    onDismiss(
        () => selected,
        () => [element],
        reason => {
            friendBar.close();
            if (reason === 'escape') trigger?.focus();
        },
    );
</script>

<div
    class="relative shrink-0"
    style:height="{layout.tabHeight}px"
    style:width="{layout.tabWidth}px"
    bind:this={element}
>
    <div
        class="absolute bottom-0 left-0 w-full"
        class:z-20={selected}
        style:height="{height}px"
    >
        <Theme skins={FRIEND_BAR_SKIN.controls}>
            <Border
                variant={FRIEND_BAR_SKIN.border}
                tint={skin.default}
                hoverTint={friend && selected ? undefined : skin.hovering}
                class="size-full"
            >
                {#if friend}
                    <!-- The XML header extends below the collapsed tab. Clip at the
                         tab's bottom, while allowing the head to protrude above it. -->
                    <div class="absolute inset-0 [clip-path:inset(-100%_-100%_0)]">
                        <div class="absolute top-[7px] left-[3px]">
                            <RegionButton
                                bind:ref={trigger}
                                interaction="underline"
                                class="block text-left text-xs font-bold text-white"
                                aria-expanded={selected}
                                onclick={() => friendBar.toggle(tabKey)}
                            >
                                <Layout
                                    definition={layout.friendHeader}
                                    regions={{ name, avatar }}
                                />
                            </RegionButton>
                        </div>
                    </div>
                    {#if selected}
                        <div
                            class="absolute left-[33px]"
                            style:top="{layout.friendHeader.height}px"
                        >
                            <Layout
                                definition={layout.controls}
                                regions={{ chat, visit, profile }}
                            />
                        </div>
                    {/if}
                {:else}
                    <Layout
                        definition={{ ...layout.find, height }}
                        regions={{ header, text, button }}
                    />
                {/if}
            </Border>
        </Theme>
    </div>
</div>

{#snippet header()}
    <RegionButton
        bind:ref={trigger}
        interaction="underline"
        class="size-full text-left text-xs leading-[14px] font-bold text-white"
        aria-expanded={selected}
        onclick={() => friendBar.toggle(tabKey)}
    >
        <Layout definition={layout.findHeader} regions={{ icon, title }} />
    </RegionButton>
{/snippet}
{#snippet icon()}<span class="icon-friendbar-find block size-full" aria-hidden="true"
    ></span>{/snippet}
{#snippet title()}<span>{i18n.t('friend.bar.find.title', 'Find Friends')}</span
    >{/snippet}
{#snippet text()}
    {#if selected}<p
            class="size-full overflow-auto bg-white p-[2px] text-xs leading-[14px] text-black"
        >
            {i18n.t(
                'friend.bar.find.text',
                'Find new friends! Go to a room and meet new people.',
            )}
        </p>{/if}
{/snippet}
{#snippet button()}
    {#if selected}<Button
            family="buttonThick"
            class="size-full font-bold"
            onclick={() => {
                friends.findNewFriends();
                friendBar.close();
            }}>{i18n.t('friend.bar.find.button', 'GO >>')}</Button
        >{/if}
{/snippet}
{#snippet name()}<span class="truncate" title={friend?.name}>{friend?.name}</span
    >{/snippet}
{#snippet avatar()}
    {#if friend}<span
            class="pointer-events-none absolute bottom-0 left-[-11px] h-[55px] w-[50px] overflow-hidden"
            ><AvatarImage
                figure={friend.figure}
                gender={friend.gender}
                headOnly
                direction={2}
                crop="face"
            /></span
        >{/if}
{/snippet}
{#snippet chat()}
    <RegionButton
        interaction="lifted"
        class="size-full"
        disabled
        aria-label={i18n.t('friend.bar.chat', 'Chat')}
        ><span class="icon-friendbar-chat block" aria-hidden="true"
        ></span></RegionButton
    >
{/snippet}
{#snippet visit()}
    {#if friend?.canFollow}<RegionButton
            interaction="lifted"
            class="size-full"
            aria-label={i18n.t('friend.bar.visit', 'Visit')}
            onclick={() => {
                friends.follow(friend.playerId);
                friendBar.close();
            }}
            ><span class="icon-friendbar-visit block" aria-hidden="true"
            ></span></RegionButton
        >{/if}
{/snippet}
{#snippet profile()}
    <RegionButton
        interaction="lifted"
        class="size-full"
        disabled
        aria-label={i18n.t('friendbar.request.profile', 'Profile')}
        ><span class="icon-friendbar-profile block" aria-hidden="true"
        ></span></RegionButton
    >
{/snippet}
