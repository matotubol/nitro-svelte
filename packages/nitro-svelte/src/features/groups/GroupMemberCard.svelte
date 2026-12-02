<script lang="ts">
    import {
        AvatarGenderType,
        GuildMemberRank,
        type GuildMember,
    } from '@nitrodevco/nitro-api';
    import { openProfile } from '#base/features/user/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';
    import type { MemberAction } from './groupMembership';

    type Props = {
        member: GuildMember;
        actions: MemberAction[];
        labels: Record<MemberAction, string>;
        busy: boolean;
        canManage: boolean;
        self: boolean;
        blocking: boolean;
        onaction: (action: MemberAction) => void;
    };
    const {
        member,
        actions,
        labels,
        busy,
        canManage,
        self,
        blocking,
        onaction,
    }: Props = $props();
    const layout = groupLayouts.member_entry;
    const r = layout.regions;
    const primary = $derived(
        actions.find(
            a =>
                a === 'approve' || a === 'promote' || a === 'demote' || a === 'unblock',
        ),
    );
    const remove = $derived(actions.find(a => a === 'reject' || a === 'kick'));
    let hover = $state(false);
    const owner = $derived(member.rank === GuildMemberRank.Owner);
    const admin = $derived(member.rank === GuildMemberRank.Admin);
    const rankIcon = $derived(
        owner
            ? 'icon_owner'
            : admin || (canManage && member.rank !== GuildMemberRank.Requested)
              ? admin !== hover
                  ? 'icon_admin_off'
                  : 'icon_admin_over'
              : null,
    );
</script>

<Border variant={0} class="h-full w-full">
    <div
        class="card"
        style:width={layout.width + 'px'}
        style:height={layout.height + 'px'}
    >
        <button
            type="button"
            class="cursor-pointer"
            style={groupRegion(r.bg_region)}
            aria-label={member.playerName}
            onclick={() => openProfile(member.playerId)}
        ></button>
        <div class="portrait" style={groupRegion(r.avatar_image)}>
            <AvatarImage
                figure={member.figure}
                gender={AvatarGenderType.Unisex}
                headOnly
                direction={2}
                crop="avatar"
                offsetY={0}
                frame={{ width: r.avatar_image.width, height: r.avatar_image.height }}
            />
        </div>
        <div class="field" style={groupRegion(r.user_name_txt)}>
            <FlashLabel
                inline
                autoSizeField
                {...layoutLabelProps(r.user_name_txt)}
                text={member.playerName}
                onloadfont={loadFlashFont}
            />
        </div>
        {#if rankIcon}<img
                class="role"
                style={groupRegion(owner ? r.icon_owner : r.admin_container)}
                src={'/assets/flash/groups/icons/' + rankIcon + '.png'}
                alt={owner
                    ? i18n.t('group.members.owner', 'Group Owner')
                    : admin
                      ? i18n.t('group.admin', 'Administrator')
                      : ''}
            />{/if}
        {#if primary}
            <RegionButton
                style={groupRegion(r.action_link_region)}
                class="cursor-pointer text-left"
                disabled={busy}
                title={labels[primary]}
                onpointerenter={() => (hover = true)}
                onpointerleave={() => (hover = false)}
                onclick={() => onaction(primary)}
            >
                {@const label = layoutLabelProps(r['action_link_region/action_link'])}
                <span
                    class="field"
                    style={groupRegion(
                        r['action_link_region/action_link'],
                        -r.action_link_region.x,
                        -r.action_link_region.y,
                    )}
                >
                    <FlashLabel
                        inline
                        autoSizeField
                        {...label}
                        color={hover ? 0x2aa1fc : 0x6f6e65}
                        format={{ ...label.format, underline: primary !== 'unblock' }}
                        text={labels[primary]}
                        onloadfont={loadFlashFont}
                    />
                </span>
            </RegionButton>
        {:else if owner && canManage && !self}
            <div class="field" style={groupRegion(r['action_link_region/action_link'])}>
                <FlashLabel
                    inline
                    autoSizeField
                    {...layoutLabelProps(r['action_link_region/action_link'])}
                    format={{ underline: false }}
                    color={0x6f6e65}
                    text={i18n.t('group.members.owner', 'Group Owner')}
                    onloadfont={loadFlashFont}
                />
            </div>
        {:else if member.memberSince}
            <div class="field" style={groupRegion(r.member_since_txt)}>
                <FlashLabel
                    inline
                    autoSizeField
                    {...layoutLabelProps(r.member_since_txt)}
                    text={i18n.t('group.members.since', 'Joined %date%', {
                        date: member.memberSince,
                    })}
                    onloadfont={loadFlashFont}
                />
            </div>
        {/if}
        {#if blocking && actions.includes('block')}
            <button
                type="button"
                class="remove"
                aria-label={labels.block}
                title={labels.block}
                style={groupRegion(r.block_region)}
                disabled={busy}
                onclick={() => onaction('block')}
            ></button>
        {/if}
        {#if remove}
            <button
                type="button"
                class="remove"
                aria-label={labels[remove]}
                title={labels[remove]}
                style={groupRegion(r.remove_region)}
                disabled={busy}
                onclick={() => onaction(remove)}
            ></button>
        {/if}
    </div>
</Border>

<style>
    .card {
        position: relative;
        overflow: hidden;
    }
    .portrait {
        display: grid;
        place-items: center;
        overflow: hidden;
        pointer-events: none;
    }
    .field {
        display: flex;
        align-items: center;
        white-space: nowrap;
        pointer-events: none;
    }
    .role {
        pointer-events: none;
    }
    .remove {
        cursor: pointer;
        background: transparent url('/assets/flash/groups/icons/icon_close_off.png')
            center no-repeat;
    }
    .remove:hover {
        background-image: url('/assets/flash/groups/icons/icon_close_over.png');
    }
    .remove:active {
        background-image: url('/assets/flash/groups/icons/icon_close_down.png');
    }
    .remove:disabled {
        opacity: 0.5;
    }
</style>
