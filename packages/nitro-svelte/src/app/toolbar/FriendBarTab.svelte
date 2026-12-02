<script lang="ts">
    import { openProfile } from '#base/features/user/api';
    import { friends, type FriendSummary } from '#base/features/friends/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { onDismiss } from '#base/lib/onDismiss.svelte';
    import { FRIEND_BAR_SKIN } from './friendBarSkin';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Layout from '#base/ui/layout/Layout.svelte';
    import ToolbarIcon from './ToolbarIcon.svelte';
    import { friendControls } from './toolbarLayout.generated';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { regionStyle } from '#base/ui/layout/layout';
    import FlashTooltip from '#base/ui/overlays/FlashTooltip.svelte';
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
    const titleField = layout.findHeader.regions.title;
    const nameField = layout.friendHeader.regions.name;
    const titleProps = layoutLabelProps(titleField);
    const nameProps = layoutLabelProps(nameField);
    const findTitle = $derived(i18n.t(titleField.caption, 'Find new friends'));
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
        role="group"
        aria-label={friend?.name ?? findTitle}
        class:z-20={selected}
        style:height="{height}px"
    >
        <Theme skins={FRIEND_BAR_SKIN.controls}>
            <Border
                variant={FRIEND_BAR_SKIN.border}
                tint={skin.default}
                hoverTint={selected ? undefined : skin.hovering}
                class="size-full"
            >
                <button
                    bind:this={trigger}
                    type="button"
                    class="tab-trigger absolute inset-0 size-full cursor-pointer"
                    aria-label={friend?.name ?? findTitle}
                    aria-expanded={selected}
                    onclick={() => friendBar.toggle(tabKey)}
                ></button>
                {#if friend}
                    <!-- The XML header extends below the collapsed tab. Clip at the
                         tab's bottom, while allowing the head to protrude above it. -->
                    <div
                        class="pointer-events-none absolute inset-0 [clip-path:inset(-100%_-100%_0)]"
                    >
                        <div
                            class="absolute text-left text-white"
                            style:top={layout.pieces.y + 'px'}
                            style:left={layout.pieces.x + 'px'}
                        >
                            <Layout
                                definition={layout.friendHeader}
                                regions={{ name, avatar }}
                            />
                        </div>
                    </div>
                    {#if selected}
                        <div
                            class="absolute"
                            style:left="{layout.pieces.x + 30}px"
                            style:top="{layout.pieces.y + layout.friendHeader.height}px"
                        >
                            <Layout
                                definition={layout.controls}
                                regions={{ chat, visit, profile }}
                            />
                        </div>
                    {/if}
                {:else}
                    <div class="pointer-events-none absolute inset-0">
                        <Layout
                            definition={{ ...layout.find, height }}
                            regions={{ header, text, button }}
                        />
                    </div>
                {/if}
            </Border>
        </Theme>
    </div>
</div>

{#snippet header()}
    <Layout definition={layout.findHeader} regions={{ icon, title }} />
{/snippet}
{#snippet icon()}<span class="icon-friendbar-find block size-full" aria-hidden="true"
    ></span>{/snippet}
{#snippet title()}
    <div class="flex h-full flex-col justify-center text-white">
        <FlashLabel
            text={findTitle}
            {...titleProps}
            topAligned
            onloadfont={loadFlashFont}
        />
    </div>
{/snippet}
{#snippet text()}
    {#if selected}<p
            class="size-full overflow-hidden bg-white p-[2px] text-xs text-black"
        >
            <FlashLabel
                text={i18n.t(
                    layout.find.regions.text.caption,
                    'Looking for a new friend? Search for Habbos.',
                )}
                {...layoutLabelProps(layout.find.regions.text)}
                topAligned
                onloadfont={loadFlashFont}
            />
        </p>{/if}
{/snippet}
{#snippet button()}
    {#if selected}<Button
            family="buttonThick"
            class="pointer-events-auto size-full font-bold"
            onclick={() => {
                friends.findNewFriends();
                friendBar.close();
            }}
            ><FlashLabel
                text={i18n.t(layout.find.regions.button.caption, 'Go get friends')}
                {...layoutLabelProps(layout.find.regions.button)}
                center
                onloadfont={loadFlashFont}
            /></Button
        >{/if}
{/snippet}
{#snippet name()}
    <FlashLabel
        text={friend?.name ?? ''}
        {...nameProps}
        class="size-full"
        topAligned
        truncate
        onloadfont={loadFlashFont}
    />
{/snippet}
{#snippet avatar()}
    {#if friend}
        {@const person = friend}
        <div class="pointer-events-auto size-full">
            <FlashTooltip
                text={i18n.t('infostand.profile.link.tooltip', '')}
                delay={100}
            >
                <button
                    type="button"
                    class="relative cursor-pointer"
                    style:width={layout.friendHeader.regions.avatar.width + 'px'}
                    style:height={layout.friendHeader.regions.avatar.height + 'px'}
                    aria-label={i18n.t('friendbar.request.profile', 'Profile') +
                        ' · ' +
                        person.name}
                    onclick={() => {
                        openProfile(person.playerId);
                        friendBar.close();
                    }}
                >
                    <span
                        class="pointer-events-none"
                        style={regionStyle(
                            layout.friendHeader.regions.avatar,
                            layout.avatarContainer,
                        )}
                    >
                        <span
                            style={regionStyle(
                                layout.avatarContainer,
                                layout.avatarCanvas,
                            )}
                        >
                            <AvatarImage
                                figure={person.figure}
                                gender={person.gender}
                                headOnly
                                direction={2}
                                crop="face"
                                resizeFrom={layout.avatarCanvas}
                            />
                        </span>
                    </span>
                </button>
            </FlashTooltip>
        </div>
    {/if}
{/snippet}

{#snippet chat()}
    <ToolbarIcon
        icon={friendControls.btn_chat}
        label={i18n.t('friend.bar.chat', 'Chat')}
    />
{/snippet}
{#snippet visit()}
    {#if friend?.canFollow}<ToolbarIcon
            icon={friendControls.btn_visit}
            label={i18n.t('friend.bar.visit', 'Visit')}
            onclick={() => {
                friends.follow(friend.playerId);
                friendBar.close();
            }}
        />{/if}
{/snippet}
{#snippet profile()}
    <ToolbarIcon
        icon={friendControls.button_profile}
        label={i18n.t('friendbar.request.profile', 'Profile')}
        onclick={() => {
            if (friend) openProfile(friend.playerId);
            friendBar.close();
        }}
    />
{/snippet}

<style>
    .tab-trigger {
        border: 0;
        padding: 0;
        background: transparent;
    }
    .tab-trigger:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: -2px;
    }
</style>
