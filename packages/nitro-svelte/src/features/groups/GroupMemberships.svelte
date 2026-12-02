<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import type { GuildInfo } from '@nitrodevco/nitro-api';
    import { openGroupSearch } from '#base/features/navigator/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashScrollList from '#base/ui/controls/FlashScrollList.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import GroupBadge from './GroupBadge.svelte';
    import GroupDetails from './GroupDetails.svelte';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';
    import { registerProfileGroupHandlers } from './handlers/register.svelte';
    import { ProfileGroupSelection } from './profileGroupSelection.state.svelte';
    import { groups } from './groups.state.svelte';

    const {
        guilds,
        isOwnProfile,
        countLabel,
    }: { guilds: readonly GuildInfo[]; isOwnProfile: boolean; countLabel: Snippet } =
        $props();
    const selection = new ProfileGroupSelection();
    registerProfileGroupHandlers(selection);
    $effect(() => {
        const list = guilds;
        untrack(() => {
            if (list.length) groups.requestEditor();
            selection.sync(list);
        });
    });
    $effect(() => () => selection.reset());
    const p = groupLayouts.profile_memberships;
    const t = groupLayouts.group_entry;
    const e = groupLayouts.no_groups;
</script>

<div class="profile-panel" style:width={p.width + 'px'} style:height={p.height + 'px'}>
    <div class="field" style={groupRegion(p.regions['all_groups/total_group_count'])}>
        {@render countLabel()}
    </div>
    {#if guilds.length}
        <FlashScrollList
            variant={100}
            style={groupRegion(p.regions['all_groups/groups_list'])}
        >
            <ul>
                {#each guilds as group (group.groupId)}
                    <li style:width={t.width + 'px'} style:height={t.height + 'px'}>
                        <button
                            type="button"
                            class="tile"
                            class:selected={group.groupId === selection.guildId}
                            aria-pressed={group.groupId === selection.guildId}
                            title={group.groupName}
                            aria-label={group.groupName}
                            onclick={() => selection.select(group.groupId)}
                        >
                            <span style={groupRegion(t.regions.group_pic_bitmap)}
                                ><GroupBadge code={group.badgeCode} /></span
                            >
                        </button>
                        {#if isOwnProfile}
                            <button
                                type="button"
                                class="star"
                                style={groupRegion(
                                    group.favourite
                                        ? t.regions.clear_favourite
                                        : t.regions.make_favourite,
                                )}
                                aria-pressed={group.favourite}
                                aria-label={group.favourite
                                    ? i18n.t('group.clearfavourite', 'Clear Favorite')
                                    : i18n.t('group.makefavourite', 'Make Favorite')}
                                disabled={!!groups.pending}
                                onclick={() => {
                                    selection.select(group.groupId);
                                    groups.toggleFavourite(group);
                                }}
                            >
                                <img
                                    src={'/assets/flash/groups/icons/' +
                                        (group.favourite
                                            ? 'extended_profile_clear_favourite'
                                            : 'extended_profile_make_favourite') +
                                        '.png'}
                                    alt=""
                                />
                            </button>
                        {/if}
                    </li>
                {/each}
            </ul>
        </FlashScrollList>
    {/if}
    <div style={groupRegion(p.regions.group_details)}>
        <Border
            variant={p.regions.group_details.style}
            tint={p.regions.group_details.color}
            class="h-full w-full"
        >
            <div
                class="content"
                style={groupRegion(
                    p.regions['group_details/group_cont'],
                    -p.regions.group_details.x,
                    -p.regions.group_details.y,
                )}
            >
                {#if !guilds.length}
                    <div class="field" style={groupRegion(e.regions.no_groups_caption)}>
                        <FlashLabel
                            inline
                            autoSizeField
                            {...layoutLabelProps(e.regions.no_groups_caption)}
                            text={isOwnProfile
                                ? i18n.t(
                                      'extendedprofile.nogroups.me',
                                      "You don't have any group memberships",
                                  )
                                : i18n.t(
                                      'extendedprofile.nogroups.user',
                                      'No group memberships',
                                  )}
                            onloadfont={loadFlashFont}
                        />
                    </div>
                    <img
                        style={groupRegion(e.regions.ext_profile_grouppic)}
                        src="/assets/flash/groups/ext_profile_grouppic.png"
                        alt=""
                    />
                    <div class="field" style={groupRegion(e.regions.no_groups_info)}>
                        <FlashLabel
                            inline
                            autoSizeField
                            {...layoutLabelProps(e.regions.no_groups_info)}
                            text={i18n.t(
                                e.regions.no_groups_info.caption,
                                'Habbo Groups are a great way to get some internet fame!',
                            )}
                            onloadfont={loadFlashFont}
                        />
                    </div>
                    <Button
                        family="containerButton"
                        variant={e.regions.view_groups_button.style}
                        style={groupRegion(e.regions.view_groups_button)}
                        onclick={openGroupSearch}
                    >
                        <span
                            class="button-icon"
                            style={groupRegion(
                                e.regions['view_groups_button/group_base_icon'],
                                -e.regions.view_groups_button.x,
                                -e.regions.view_groups_button.y,
                            )}
                            ><img
                                src="/assets/flash/groups/icons/group_base_icon.png"
                                alt=""
                            /></span
                        >
                        <span
                            class="field"
                            style={groupRegion(
                                e.regions['view_groups_button/text2'],
                                -e.regions.view_groups_button.x,
                                -e.regions.view_groups_button.y,
                            )}
                            ><FlashLabel
                                inline
                                {...layoutLabelProps(
                                    e.regions['view_groups_button/text2'],
                                )}
                                text={i18n.t(
                                    e.regions['view_groups_button/text2'].caption,
                                    'Check out the hottest Groups',
                                )}
                                onloadfont={loadFlashFont}
                            /></span
                        >
                    </Button>
                {:else if selection.detail}
                    {#key selection.guildId}<GroupDetails
                            group={selection.detail}
                            embedded
                        />{/key}
                {:else if selection.failed}
                    <Button onclick={() => selection.select(selection.guildId)}
                        >{i18n.t('generic.retry', 'Retry')}</Button
                    >
                {/if}
            </div>
        </Border>
    </div>
</div>

<style>
    .profile-panel {
        position: relative;
    }
    .profile-panel ul {
        margin: 0;
        padding: 0;
        list-style: none;
    }
    .profile-panel li {
        position: relative;
    }
    .field {
        display: flex;
        align-items: center;
        white-space: pre;
    }
    .tile {
        cursor: pointer;
        position: absolute;
        inset: 0;
        background: transparent
            url('/assets/flash/achievements/achievement_inactive.png') center no-repeat;
        image-rendering: var(--ui-image-rendering);
    }
    .tile.selected {
        background-image: url('/assets/flash/achievements/achievement_active.png');
    }
    .star,
    .button-icon {
        display: grid;
        place-items: center;
    }
    .star {
        cursor: pointer;
    }
    .content {
        overflow: hidden;
    }
</style>
