<script lang="ts">
    import {
        GuildMemberSearchType,
        GuildMembershipStatus,
        GuildType,
    } from '@nitrodevco/nitro-api';
    import type { HabboGroupDetailsMessageType } from '@nitrodevco/nitro-packets';
    import { uiImageRendering } from '#base/lib/displayDensity';
    import { catalogNavigation } from '#base/features/catalog/api';
    import { openGroupForum } from '#base/features/forums/api';
    import { openGroupSearch } from '#base/features/navigator/api';
    import { room } from '#base/features/room/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashScrollList from '#base/ui/controls/FlashScrollList.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import GroupFurnitureReturn from './GroupFurnitureReturn.svelte';
    import { user } from '#base/features/user/api';
    import GroupBadge from './GroupBadge.svelte';
    import GroupDetailLink from './GroupDetailLink.svelte';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';
    import { canJoinGroup } from './groupMembership';
    import { groups } from './groups.state.svelte';

    const {
        group,
        embedded = false,
    }: { group: HabboGroupDetailsMessageType; embedded?: boolean } = $props();
    const card = groupLayouts.group;
    const r = card.regions;
    type Field = keyof typeof r;
    let confirmation = $state<'leave' | 'delete'>();
    const member = $derived(group.status === GuildMembershipStatus.Member);
    const pending = $derived(
        group.pendingMemberCount > 0 && (group.isAdmin || group.isOwner),
    );
    const role = $derived(group.isOwner ? 'owner' : group.isAdmin ? 'admin' : 'member');
    const policyIcon = $derived(
        group.guildType === GuildType.Regular ? 5 : group.guildType,
    );
    const manageY = $derived(pending ? 16 : 0);
    const members = (search: GuildMemberSearchType) =>
        groups.openGroupMembers(group, search, !embedded);
    function settings() {
        groups.openSettings(group, !embedded);
        windows.show('groups');
    }
</script>

{#snippet text(field: Field, caption: string)}
    <FlashLabel
        {...layoutLabelProps(r[field])}
        text={caption}
        onloadfont={loadFlashFont}
        inline
        autoSizeField={r[field].tag === 'text'}
    />
{/snippet}
{#snippet link(hit: Field, field: Field, caption: string, action: () => void, dy = 0)}
    <GroupDetailLink {hit} {field} text={caption} onclick={action} {dy} />
{/snippet}

<Border variant={0} tint={card.color}>
    <div class="card" style:width={card.width + 'px'} style:height={card.height + 'px'}>
        <div class="badge" style={groupRegion(r.group_logo)}>
            <span style:--ui-image-rendering={uiImageRendering(2)}>
                <GroupBadge code={group.badgeCode} />
            </span>
        </div>
        {#if group.guildType <= GuildType.Private}
            <img
                style={groupRegion(r.grouptype_region_0)}
                src={'/assets/flash/groups/icons/grouptype_icon_' + policyIcon + '.png'}
                alt={i18n.t(
                    'group.type.' + group.guildType,
                    ['Regular group', 'Exclusive group', 'Private group'][
                        group.guildType
                    ],
                )}
            />
        {/if}
        {#if group.membersCanDecorate}
            <img
                style={groupRegion(r.group_decorate_icon_region)}
                src="/assets/flash/groups/icons/group_decorate_icon.png"
                alt={i18n.t(
                    'group.edit.settings.decoration.members.help',
                    'Members can decorate.',
                )}
            />
        {/if}
        <div
            class="field name"
            style={groupRegion(
                r.group_name,
                group.membersCanDecorate ? r.group_decorate_icon_region.width : 0,
            )}
            title={group.name}
        >
            <FlashLabel
                {...layoutLabelProps(r.group_name)}
                text={group.name}
                onloadfont={loadFlashFont}
                truncate
            />
        </div>
        <div class="field" style={groupRegion(r.created_txt)}>
            {@render text(
                'created_txt',
                i18n.t('group.created', 'Created %date% by %owner%', {
                    date: group.createdAt,
                    owner: group.ownerName,
                }),
            )}
        </div>
        <FlashScrollList
            variant={0}
            style={groupRegion({
                ...r.group_description_item_list,
                width:
                    r.group_description_scrollbar.x +
                    r.group_description_scrollbar.width -
                    r.group_description_item_list.x,
            })}
        >
            <div
                style:width={r['group_description_item_list/group_description'].width +
                    'px'}
            >
                <FlashLabel
                    {...layoutLabelProps(
                        r['group_description_item_list/group_description'],
                    )}
                    text={group.description}
                    onloadfont={loadFlashFont}
                />
            </div>
        </FlashScrollList>
        {@render link(
            'members_region',
            'members_region/members_txt',
            i18n.t('group.membercount', 'Members: %totalMembers%', {
                totalMembers: String(group.memberCount),
            }),
            () => members(GuildMemberSearchType.All),
        )}
        {#if pending}
            {@render link(
                'pending_members_region',
                'pending_members_region/pending_members_txt',
                i18n.t('group.pendingmembercount', 'Pending: %amount%', {
                    amount: String(group.pendingMemberCount),
                }),
                () => members(GuildMemberSearchType.Pending),
            )}
        {/if}
        {#if group.isGuild && group.isOwner}
            {@render link(
                'manage_guild_region',
                'manage_guild_region/manage_guild_link',
                i18n.t('group.manage', 'Manage'),
                settings,
                manageY,
            )}
            {#if config.values['group.deletion.enabled'] === true}
                {@render link(
                    'delete_guild_region',
                    'delete_guild_region/delete_guild_link',
                    i18n.t('group.delete', 'Delete Group'),
                    () => (confirmation = 'delete'),
                    r.pending_members_region.y + manageY + 16 - r.delete_guild_region.y,
                )}
            {/if}
        {/if}
        {#if group.roomId > 0}
            {@render link(
                'group_room_link_region',
                'group_room_link_region/group_room_link',
                i18n.t('group.linktobase', 'Go to Group homeroom', {
                    room_name: group.roomName,
                }),
                () => room.enter(group.roomId),
            )}
        {/if}
        {@render link(
            'buy_furni_link_region',
            'buy_furni_link_region/buy_furni_link',
            i18n.t('group.buyfurni', 'Buy Group Furni'),
            () => catalogNavigation.open('guild_custom_furni'),
        )}
        {@render link(
            'show_groups_link_region',
            'show_groups_link_region/show_groups_link',
            i18n.t('group.showgroups', 'View Most Popular Groups'),
            openGroupSearch,
        )}
        {#if group.hasForum}
            {@render link(
                'show_forum_link_region',
                'show_forum_link_region/show_forum_link',
                i18n.t('group.showforum', 'View group forum'),
                () => openGroupForum(group.guildId),
            )}
        {/if}
        {#if member && group.isGuild}
            <img
                style={groupRegion(r.you_are_owner_region)}
                src={'/assets/flash/groups/icons/group_icon_big_' + role + '.png'}
                alt={i18n.t('group.' + role, role)}
            />
        {/if}
        {#if canJoinGroup(group) || (member && group.isGuild && !group.isOwner)}
            {@const field = member
                ? 'leave_button'
                : group.guildType === GuildType.Exclusive
                  ? 'request_membership_button'
                  : 'join_button'}
            <Button
                family="buttonThick"
                variant={r[field].style}
                style={groupRegion(r[field])}
                disabled={!!groups.pending}
                onclick={() => {
                    if (member) confirmation = 'leave';
                    else groups.changeMembership(group, embedded);
                }}
            >
                {@render text(
                    field,
                    i18n.t(
                        r[field].caption,
                        member
                            ? 'Leave Group'
                            : group.guildType === GuildType.Exclusive
                              ? 'Request membership'
                              : 'Join Group',
                    ),
                )}
            </Button>
        {:else if group.status === GuildMembershipStatus.Pending}
            <div class="field" style={groupRegion(r.membership_pending_txt)}>
                {@render text(
                    'membership_pending_txt',
                    i18n.t(r.membership_pending_txt.caption, 'Membership requested'),
                )}
            </div>
        {:else if member && !group.isGuild}
            <i
                aria-hidden="true"
                class="member-check"
                style={groupRegion(r.youaremember_icon)}
            ></i>
            <div class="field" style={groupRegion(r.youaremember_txt)}>
                {@render text(
                    'youaremember_txt',
                    i18n.t(r.youaremember_txt.caption, 'You are a member'),
                )}
            </div>
        {/if}
    </div>
</Border>
{#if confirmation}
    <ModalDialog
        variant={3}
        title={i18n.t(
            confirmation === 'delete'
                ? 'group.deleteconfirm.title'
                : 'group.leaveconfirm.title',
            'Are you sure?',
        )}
        onclose={() => (confirmation = undefined)}
    >
        <p>
            {confirmation === 'delete'
                ? i18n.t(
                      'group.deleteconfirm.desc',
                      'Deleting this group returns all homeroom furniture to its owners and removes the memberships and forum.',
                  )
                : i18n.t(
                      'group.leaveconfirm.desc',
                      'Are you sure you want to leave the Group?',
                  )}
        </p>
        {#if confirmation === 'leave'}
            <GroupFurnitureReturn
                guildId={group.guildId}
                playerId={user.userId}
                name={user.name}
            />
        {/if}
        {#snippet actions()}
            <Button onclick={() => (confirmation = undefined)}
                >{i18n.t('cancel', 'Cancel')}</Button
            >
            <Button
                disabled={!!groups.pending}
                onclick={() => {
                    if (confirmation === 'delete') groups.deactivate(group);
                    else groups.changeMembership(group, embedded);
                    confirmation = undefined;
                }}>{i18n.t('generic.confirm', 'Confirm')}</Button
            >
        {/snippet}
    </ModalDialog>
{/if}

<style>
    .card {
        position: relative;
        overflow: hidden;
    }
    .field {
        display: flex;
        align-items: center;
        white-space: nowrap;
        pointer-events: none;
    }
    .name {
        display: grid;
    }
    .member-check {
        mask: url('/assets/icons/habbo-icons.png') -65px 0 no-repeat;
        background: #3ce600;
    }
    .badge {
        display: grid;
        place-items: center;
    }
    .badge span {
        transform: scale(2);
        image-rendering: var(--ui-image-rendering);
    }
</style>
