<script lang="ts">
    import { untrack } from 'svelte';
    import { GuildMemberSearchType, type GuildMember } from '@nitrodevco/nitro-api';
    import type { GuildMembersMessageType } from '@nitrodevco/nitro-packets';
    import { user } from '#base/features/user/api';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { TimerBag } from '#base/lib/TimerBag';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import GroupFurnitureReturn from './GroupFurnitureReturn.svelte';
    import GroupBadge from './GroupBadge.svelte';
    import GroupMemberCard from './GroupMemberCard.svelte';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';
    import { memberActions, type MemberAction } from './groupMembership';
    import { groups } from './groups.state.svelte';

    const { page }: { page: GuildMembersMessageType } = $props();
    const regions = groupLayouts.guild_members_window.regions;
    const entry = groupLayouts.member_entry;
    const timers = new TimerBag();
    let filter = $state(untrack(() => page.nameFilter));
    let confirmation = $state<{ action: 'kick' | 'block'; member: GuildMember }>();
    let waiting = $state(false);
    const blocking = $derived(config.values['group.blocking.enabled'] === true);
    const labels = $derived({
        approve: i18n.t('group.members.accept', 'Accept'),
        reject: i18n.t('group.members.reject', 'Reject'),
        promote: i18n.t('group.members.giverights', 'Give Admin Rights'),
        demote: i18n.t('group.members.removerights', 'Remove rights'),
        kick: i18n.t('group.members.kick', 'Remove'),
        block: i18n.t('group.members.block', 'Block'),
        unblock: i18n.t('group.members.unblock', 'Unblock'),
    } satisfies Record<MemberAction, string>);
    const options = $derived([
        {
            value: GuildMemberSearchType.All,
            label: i18n.t('group.members.search.all', 'All members'),
        },
        {
            value: GuildMemberSearchType.Admins,
            label: i18n.t('group.members.search.admins', 'Administrators'),
        },
        ...(page.allowedToManage
            ? [
                  {
                      value: GuildMemberSearchType.Pending,
                      label: i18n.t('group.members.search.pending', 'Pending requests'),
                  },
                  ...(blocking
                      ? [
                            {
                                value: GuildMemberSearchType.Blocked,
                                label: i18n.t(
                                    'group.members.search.blocked',
                                    'Blocked members',
                                ),
                            },
                        ]
                      : []),
              ]
            : []),
    ]);
    const pages = $derived(Math.max(1, Math.ceil(page.totalEntries / page.pageSize)));
    const pageLabel = $derived(
        i18n
            .t(
                'group.members.pageinfo',
                '%amount% matching users. Page %page% / %totalPages%',
                { amount: String(page.totalEntries), totalPages: String(pages) },
            )
            .split('%page%'),
    );
    const box = (name: keyof typeof regions) => groupRegion(regions[name]);
    $effect(() => () => timers.disposeAll());

    function query(index = 0, type = page.searchType) {
        timers.disposeAll();
        waiting = false;
        groups.openMembers(filter.trim(), type, index);
    }
    function schedule(event: Event & { currentTarget: HTMLInputElement }) {
        filter = event.currentTarget.value;
        timers.disposeAll();
        waiting = true;
        timers.timeout(() => query(), 1000);
    }
    function goToPage(input: HTMLInputElement) {
        const num = Number(input.value);
        if (
            Number.isInteger(num) &&
            num >= 1 &&
            num <= pages &&
            num !== page.pageIndex + 1
        )
            query(num - 1);
        else input.value = String(page.pageIndex + 1);
    }
    function action(member: GuildMember, choice: MemberAction) {
        if (choice === 'kick' || choice === 'block')
            confirmation = { action: choice, member };
        else groups.manage(member, choice);
    }
</script>

<div
    class="members"
    style:width={groupLayouts.guild_members_window.width + 'px'}
    style:height={regions.footer_cont.y + regions.footer_cont.height + 'px'}
>
    <div style={box('header_cont/group_logo')}>
        <GroupBadge code={page.badgeCode} />
    </div>
    <form
        onsubmit={e => {
            e.preventDefault();
            query();
        }}
    >
        <input
            class="filter"
            style={box('header_cont/filter_members_input')}
            value={filter}
            oninput={schedule}
            maxlength="64"
            aria-label={i18n.t('group.members.searchinfo', 'Search for user...')}
            placeholder={i18n.t('group.members.searchinfo', 'Search for user...')}
        />
        {#if waiting || groups.loading}
            <span
                role="status"
                aria-label={i18n.t('generic.loading', 'Loading…')}
                class="habbo-icon icon-loading-1 search-progress"
                style={box('header_cont/searching_icon')}
            ></span>
        {/if}
    </form>
    <div style={box('header_cont/type_drop_menu')}>
        <Select
            variant={regions['header_cont/type_drop_menu'].style}
            value={page.searchType}
            {options}
            label={i18n.t('group.members.filter', 'Filter members')}
            onchange={(value: GuildMemberSearchType) => query(0, value)}
        >
            {#snippet labelContent(label: string)}<FlashLabel
                    inline
                    text={label}
                    textStyle="u_regular"
                    onloadfont={loadFlashFont}
                />{/snippet}
        </Select>
    </div>
    <ul
        style={box('members_cont')}
        style:grid-template-columns={`repeat(2,${entry.width}px)`}
        style:grid-auto-rows={entry.height + 'px'}
        aria-busy={groups.loading}
    >
        {#each page.members as member (member.playerId)}
            <li>
                <GroupMemberCard
                    {member}
                    {blocking}
                    self={member.playerId === user.userId}
                    canManage={page.allowedToManage}
                    actions={memberActions(
                        member,
                        user.userId,
                        page.allowedToManage,
                        !!groups.detail?.isOwner,
                    )}
                    {labels}
                    busy={!!groups.pending || groups.loading}
                    onaction={(choice: MemberAction) => action(member, choice)}
                />
            </li>
        {/each}
    </ul>
    {#if page.pageIndex > 0}
        <Button
            family="containerButton"
            variant={regions['footer_cont/previous_page_button'].style}
            style={box('footer_cont/previous_page_button')}
            aria-label={i18n.t('generic.previous', 'Previous')}
            onclick={() => query(page.pageIndex - 1)}
            ><i
                aria-hidden="true"
                class="habbo-icon icon-tri-arrow-left absolute brightness-0"
                style:left={regions['footer_cont/previous_page_button/icon1'].x + 'px'}
                style:top={regions['footer_cont/previous_page_button/icon1'].y + 'px'}
            ></i></Button
        >
    {/if}
    <div class="pagination" style={box('footer_cont/itemlist_horizontal4')}>
        <span
            style:opacity={regions['footer_cont/itemlist_horizontal4/pagina_text_start']
                .blend}
            ><FlashLabel
                inline
                {...layoutLabelProps(
                    regions['footer_cont/itemlist_horizontal4/pagina_text_start'],
                )}
                text={pageLabel[0] ?? ''}
                onloadfont={loadFlashFont}
            /></span
        >
        {#key page.pageIndex}
            <input
                aria-label={i18n.t('group.members.page', 'Page')}
                inputmode="numeric"
                value={page.pageIndex + 1}
                onchange={event => goToPage(event.currentTarget)}
                onkeydown={event => {
                    if (event.key === 'Enter') goToPage(event.currentTarget);
                }}
            />
        {/key}
        <span
            style:opacity={regions['footer_cont/itemlist_horizontal4/pagina_text_end']
                .blend}
            ><FlashLabel
                inline
                {...layoutLabelProps(
                    regions['footer_cont/itemlist_horizontal4/pagina_text_end'],
                )}
                text={pageLabel[1] ?? ''}
                onloadfont={loadFlashFont}
            /></span
        >
    </div>
    {#if page.pageIndex + 1 < pages}
        <Button
            family="containerButton"
            variant={regions['footer_cont/next_page_button'].style}
            style={box('footer_cont/next_page_button')}
            aria-label={i18n.t('generic.next', 'Next')}
            onclick={() => query(page.pageIndex + 1)}
            ><i
                aria-hidden="true"
                class="habbo-icon icon-tri-arrow-right absolute brightness-0"
                style:left={regions['footer_cont/next_page_button/icon1'].x + 'px'}
                style:top={regions['footer_cont/next_page_button/icon1'].y + 'px'}
            ></i></Button
        >
    {/if}
</div>
{#if confirmation}
    <ModalDialog
        variant={3}
        title={i18n.t('group.members.title', '%groupName% Members', {
            groupName: page.name,
        })}
        onclose={() => (confirmation = undefined)}
    >
        <p>
            {i18n.t(
                confirmation.action === 'block'
                    ? 'group.block.confirm'
                    : 'group.kickconfirm_nofurni.desc',
                confirmation.action === 'block'
                    ? 'Block %user% from joining this group?'
                    : 'Remove %user% from this group?',
                { user: confirmation.member.playerName },
            )}
        </p>
        <GroupFurnitureReturn
            guildId={page.guildId}
            playerId={confirmation.member.playerId}
            name={confirmation.member.playerName}
        />
        {#snippet actions()}
            <Button onclick={() => (confirmation = undefined)}
                >{i18n.t('cancel', 'Cancel')}</Button
            >
            <Button
                disabled={!!groups.pending}
                onclick={() => {
                    if (confirmation)
                        groups.manage(confirmation.member, confirmation.action);
                    confirmation = undefined;
                }}>{i18n.t('generic.confirm', 'Confirm')}</Button
            >
        {/snippet}
    </ModalDialog>
{/if}

<style>
    .members {
        position: relative;
    }
    .members ul {
        display: grid;
        align-content: start;
        gap: 5px;
        margin: 0;
        padding: 0;
        list-style: none;
        overflow: hidden;
    }
    .filter,
    .pagination input {
        box-sizing: border-box;
        border: 1px solid black;
        background: white;
        color: black;
        border-radius: 0;
        padding: 1px 2px;
    }
    .filter {
        font:
            13px Ubuntu,
            sans-serif;
    }
    .search-progress {
        animation: search-frames 640ms steps(4, end) infinite;
    }
    @keyframes search-frames {
        from {
            background-position-x: -181px;
        }
        to {
            background-position-x: -245px;
        }
    }
    .pagination {
        display: flex;
        align-items: start;
        justify-content: center;
        gap: 2px;
        white-space: pre;
    }
    .pagination span {
        display: flex;
        align-items: center;
        height: 17px;
    }
    .pagination input {
        width: 21px;
        height: 17px;
        text-align: left;
        font:
            9px Goldfish,
            sans-serif;
    }
</style>
