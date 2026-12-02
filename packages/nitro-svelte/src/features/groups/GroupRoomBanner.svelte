<script lang="ts">
    import { GuildType } from '@nitrodevco/nitro-api';
    import type { HabboGroupDetailsMessageType } from '@nitrodevco/nitro-packets';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import GroupBadge from './GroupBadge.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';
    import { canJoinGroup } from './groupMembership';

    const {
        group,
        pending,
        oninfo,
        onmanage,
        onjoin,
    }: {
        group: HabboGroupDetailsMessageType;
        pending: boolean;
        oninfo: () => void;
        onmanage: () => void;
        onjoin: () => void;
    } = $props();
    const layout = groupLayouts.group_room_info;
    const r = layout.regions;
    // The original room card re-expands whenever the server delivers new group details.
    let collapsedFor = $state.raw<HabboGroupDetailsMessageType>();
    const expanded = $derived(collapsedFor !== group);
    const title = $derived(i18n.t('group.homeroominfo.title', 'Group homeroom'));
    const action = $derived(
        group.isOwner
            ? 'manage_button'
            : canJoinGroup(group)
              ? group.guildType === GuildType.Exclusive
                  ? 'request_membership_button'
                  : 'join_button'
              : undefined,
    );
    const text = $derived(
        action === 'manage_button'
            ? i18n.t('group.manage', 'Manage')
            : action === 'request_membership_button'
              ? i18n.t('group.requestmembership', 'Request membership')
              : i18n.t('group.join', 'Join Group'),
    );
</script>

<section
    class="room-group"
    aria-label={title}
    style:width={layout.width + 'px'}
    style:height={(expanded ? r.bg_expanded.height : r.bg_contracted.height) + 'px'}
>
    <img
        alt=""
        class="art"
        src={'/assets/flash/groups/' +
            (expanded ? 'group_bg.png' : 'event_bg_contracted.png')}
        style={groupRegion(expanded ? r.bg_expanded : r.bg_contracted)}
    />
    <img
        alt=""
        class="art"
        src="/assets/flash/groups/icons/group_base_icon.png"
        style={groupRegion(r['content_cont/group_base_icon'])}
    />
    <div class="heading" style={groupRegion(r['content_cont/header_txt'])}>
        <FlashLabel
            {...layoutLabelProps(r['content_cont/header_txt'])}
            center
            text={title}
            onloadfont={loadFlashFont}
        />
    </div>
    <button
        type="button"
        class="hit-area"
        style={groupRegion(r.title_region)}
        aria-label={title}
        aria-expanded={expanded}
        onclick={() => (collapsedFor = expanded ? group : undefined)}
    ></button>
    {#if expanded}
        <div style={groupRegion(r['content_cont/group_logo'])}>
            <GroupBadge code={group.badgeCode} />
        </div>
        <div class="name" style={groupRegion(r['content_cont/group_name_txt'])}>
            <FlashLabel
                {...layoutLabelProps(r['content_cont/group_name_txt'])}
                text={group.name}
                maxLines={3}
                onloadfont={loadFlashFont}
            />
        </div>
        <button
            type="button"
            class="hit-area"
            style={groupRegion(r.info_region)}
            aria-label={group.name}
            onclick={oninfo}
        ></button>
        {#if action}
            <Button
                family="buttonThick"
                variant={r[`content_cont/${action}`].style}
                style={groupRegion(r[`content_cont/${action}`])}
                disabled={action !== 'manage_button' && pending}
                onclick={action === 'manage_button' ? onmanage : onjoin}
            >
                <FlashLabel
                    {...layoutLabelProps(r[`content_cont/${action}`])}
                    center
                    {text}
                    onloadfont={loadFlashFont}
                />
            </Button>
        {/if}
    {/if}
</section>

<style>
    .room-group {
        position: relative;
        flex: none;
        pointer-events: auto;
        overflow: hidden;
        font:
            13px Ubuntu,
            sans-serif;
        color: white;
    }
    .art {
        pointer-events: none;
        image-rendering: var(--ui-image-rendering);
    }
    .heading,
    .name {
        padding: 2px;
        pointer-events: none;
        overflow: hidden;
    }
    .hit-area {
        cursor: pointer;
        background: none;
        border: 0;
        padding: 0;
    }
    .hit-area:focus-visible {
        outline: 2px solid white;
        outline-offset: -3px;
    }
</style>
