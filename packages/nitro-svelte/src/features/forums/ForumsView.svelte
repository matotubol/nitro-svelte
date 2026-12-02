<script lang="ts">
    import { untrack } from 'svelte';
    import { innerWidth, innerHeight } from 'svelte/reactivity/window';
    import type { UpdateForumSettingsComposerType } from '@nitrodevco/nitro-packets';
    import { GuildForumList } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { socket } from '#base/runtime/net/socket.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashScrollList from '#base/ui/controls/FlashScrollList.svelte';
    import ForumLabel from './ForumLabel.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import ForumBanner from './ForumBanner.svelte';
    import ForumComposer from './ForumComposer.svelte';
    import { rowDetails } from './forumText';
    import ForumRows from './ForumRows.svelte';
    import ForumSettings from './ForumSettings.svelte';
    import { forumLayouts } from './forumLayouts.generated';
    import { forums, PAGE_SIZE } from './forums.state.svelte';

    const main = forumLayouts.main;
    const r = main.regions;
    let board = $state<HTMLDivElement>();
    const dialogOrigin = () => {
        const rect = board
            ?.closest('section[data-window="forums"]')
            ?.getBoundingClientRect();
        return { x: rect?.right ?? 0, y: rect?.top ?? 100 };
    };
    const route = $derived(forums.route);
    const forum = $derived(forums.forum);
    const busy = $derived(Boolean(forums.pending));
    const draft = $derived(
        forums.draft &&
            route.page !== 'directory' &&
            forums.draft.groupId === route.groupId &&
            forums.draft.threadId ===
                (route.page === 'messages' ? route.thread.threadId : 0)
            ? forums.draft
            : null,
    );
    const total = $derived(
        route.page === 'directory'
            ? (forums.directory?.totalAmount ?? 0)
            : route.page === 'threads'
              ? (forum?.totalThreads ?? 0)
              : route.thread.totalMessages,
    );
    const lists = [
        {
            key: GuildForumList.MyForums,
            short: 'my',
            name: 'My Forums',
            description: 'Forums for the groups you belong to.',
        },
        {
            key: GuildForumList.MostActive,
            short: 'active',
            name: 'Most Active Forums',
            description: 'Public forums with the most posts in the last seven days.',
        },
        {
            key: GuildForumList.MostViewed,
            short: 'popular',
            name: 'Most Viewed Forums',
            description: 'Public forums with the most readers in the last seven days.',
        },
    ];
    const list = $derived(
        lists.find(item => route.page === 'directory' && item.key === route.list) ??
            lists[1],
    );
    const title = $derived(
        route.page === 'directory'
            ? i18n.t('groupforum.view.forums_header.' + list.key, list.name)
            : (forum?.name ?? i18n.t('groupforum.view.window_title', 'Group Forum')),
    );
    const desc = $derived(
        route.page === 'directory'
            ? i18n.t('groupforum.view.forums_description.' + list.key, list.description)
            : (forum?.description ?? ''),
    );
    const heading = $derived(
        route.page === 'directory'
            ? i18n.t('groupforum.view.forums_list.' + list.key, list.name)
            : route.page === 'threads'
              ? i18n.t('groupforum.view.all_threads', 'All threads')
              : route.thread.subject,
    );
    let preferredWidth = $state<number>(main.width),
        preferredHeight = $state<number>(main.height);
    const width = $derived(
            Math.min(preferredWidth, innerWidth.current ?? preferredWidth),
        ),
        height = $derived(Math.min(preferredHeight, (innerHeight.current ?? 640) - 72));
    const last = $derived(Math.max(0, Math.ceil(total / PAGE_SIZE) - 1) * PAGE_SIZE);
    const allowed = $derived(
        Boolean(
            forum &&
            route.page !== 'directory' &&
            (route.page === 'threads'
                ? !forum.postThreadError
                : !forum.postMessageError &&
                  (!route.thread.isLocked || !forum.moderateError)),
        ),
    );
    function page(offset: number) {
        if (route.page === 'directory') forums.openDirectory(route.list, offset);
        else if (route.page === 'threads') forums.openForum(route.groupId, offset);
        else forums.openThread(route.groupId, route.thread, offset);
    }
    function backOrMark() {
        if (route.page === 'messages') forums.openForum(route.groupId);
        else forums.markRead();
    }
    $effect(() => {
        if (socket.isAuthenticated)
            untrack(() => {
                if (forums.phase !== 'loading') forums.refresh();
            });
    });
</script>

<FloatingPanel
    id="forums"
    variant={3}
    {width}
    {height}
    initialX={Math.max(0, ((innerWidth.current ?? width) - width) / 2)}
    initialY={Math.max(0, Math.min(100, (innerHeight.current ?? 740) - height - 72))}
    title={i18n.t('groupforum.view.window_title', 'Group Forum')}
    resizable
    minWidth={Math.min(400, innerWidth.current ?? 400)}
    minHeight={Math.min(525, (innerHeight.current ?? 640) - 72)}
    onresize={(w, h) => {
        preferredWidth = w;
        preferredHeight = h;
    }}
    contentHorizontalInset={1}
    contentBottomInset={4}
>
    <div class="board" bind:this={board}>
        <ForumBanner {title} description={desc} {forum} list={list.key}>
            {#if route.page !== 'directory' && forum?.canChangeSettings}
                <Border variant={1}
                    ><button
                        type="button"
                        class="settings"
                        onclick={() => (forums.editingSettings = true)}
                        disabled={busy}
                    >
                        <img
                            src="/assets/flash/purse/pursearea_settings_icon.png"
                            alt=""
                        />
                        <ForumLabel
                            region={r['top_part/settings_button/text2']}
                            inline
                            text={i18n.t('groupforum.view.settings.header', 'Settings')}
                        />
                    </button></Border
                >
            {/if}
        </ForumBanner>
        <nav aria-label="Forum shortcuts" style:height={r.shortcuts.height + 'px'}>
            <ForumLabel
                inline
                region={r['shortcuts/header']}
                text={rowDetails('groupforum.view.shortcuts.header', 'Quick Links:')}
            />
            {#each lists as tab (tab.key)}
                <button
                    type="button"
                    aria-current={route.page === 'directory' && route.list === tab.key
                        ? 'page'
                        : undefined}
                    onclick={() => forums.openDirectory(tab.key)}
                >
                    <ForumLabel
                        inline
                        region={r['shortcuts/my']}
                        text={rowDetails(
                            'groupforum.view.shortcuts.' + tab.short,
                            tab.name,
                        )}
                    />
                </button>
            {/each}
        </nav>
        <div class="body">
            <h3 title={heading} style:height={r.list_header.height + 'px'}>
                <ForumLabel region={r.list_header} text={heading} truncate />
            </h3>
            <Border variant={r.list_border.style} class="forum-list-border">
                <FlashScrollList
                    variant={3}
                    aria-label={heading}
                    class="forum-viewport"
                >
                    {#if forums.phase === 'loading' || forums.phase === 'idle'}<span
                            class="sr-only"
                            role="status">Loading forums...</span
                        >
                    {:else if forums.phase === 'denied' || forums.phase === 'failed'}
                        <p role="status">
                            {forums.phase === 'denied'
                                ? 'You do not have permission to read this discussion.'
                                : 'The forum did not respond.'}
                        </p>
                        <Button onclick={() => forums.refresh()}>Retry</Button>
                    {:else}<ForumRows />{/if}
                </FlashScrollList>
            </Border>
            <footer>
                <Button
                    family="containerButton"
                    variant={3}
                    tint="#dddddd"
                    onclick={backOrMark}
                    disabled={forums.phase !== 'ready' || busy}
                >
                    <ForumLabel
                        inline
                        region={r['back_button/back_button_label']}
                        text={route.page === 'messages'
                            ? i18n.t('groupforum.view.back', 'Back')
                            : i18n.t('groupforum.view.mark_read', 'Mark As Read')}
                    />
                </Button>
                <div class="spacer"></div>
                {#if route.page !== 'directory'}
                    <Button
                        family="containerButton"
                        variant={3}
                        tint="#0a9bc5"
                        disabled={!allowed || busy || forums.phase !== 'ready'}
                        onclick={() => forums.beginPost()}
                    >
                        <ForumLabel
                            inline
                            region={r['post_button/post_button_label']}
                            text={route.page === 'threads'
                                ? i18n.t('groupforum.view.start_thread', 'New Thread')
                                : i18n.t('groupforum.view.reply', 'Reply')}
                        />
                    </Button>
                {/if}
                <div class="pages">
                    {#snippet turnPage(
                        label: string,
                        text: string,
                        offset: number,
                        reached: boolean,
                    )}
                        <Button
                            family="containerButton"
                            variant={3}
                            aria-label={label}
                            disabled={reached || forums.phase !== 'ready'}
                            onclick={() => page(offset)}
                        >
                            <ForumLabel
                                inline
                                region={r['container7/show_first/label1']}
                                {text}
                            />
                        </Button>
                    {/snippet}
                    {@render turnPage('First page', '<<', 0, !route.offset)}
                    {@render turnPage(
                        'Previous page',
                        '<',
                        Math.max(0, route.offset - PAGE_SIZE),
                        !route.offset,
                    )}
                    <span
                        ><ForumLabel
                            region={r['container7/page_info']}
                            center
                            text={Math.floor(route.offset / PAGE_SIZE) +
                                1 +
                                '/' +
                                (last / PAGE_SIZE + 1)}
                        /></span
                    >
                    {@render turnPage(
                        'Next page',
                        '>',
                        route.offset + PAGE_SIZE,
                        route.offset >= last,
                    )}
                    {@render turnPage('Last page', '>>', last, route.offset >= last)}
                </div>
            </footer>
            <div class="status" role="status">
                <ForumLabel
                    center
                    region={r['container8/status']}
                    text={forums.failure
                        ? forums.refusalMessage ||
                          (forums.failure === 'denied'
                              ? 'The server declined this change.'
                              : 'The server has not confirmed this change. Refresh the discussion before sending again.')
                        : route.page === 'directory'
                          ? rowDetails('groupforum.view.forums_list.status', '')
                          : ''}
                />
            </div>
        </div>
    </div>
</FloatingPanel>
{#if forum && route.page !== 'directory'}
    {#if forums.editingSettings && forum.canChangeSettings}
        {#key forum.groupId}<ForumSettings
                {forum}
                {busy}
                origin={dialogOrigin()}
                oncancel={() => (forums.editingSettings = false)}
                onsave={(data: UpdateForumSettingsComposerType) =>
                    forums.saveSettings(data)}
            />{/key}
    {/if}
    {#if draft}<ForumComposer
            {forum}
            {draft}
            {busy}
            origin={dialogOrigin()}
            threadTitle={route.page === 'messages' ? route.thread.subject : ''}
        />{/if}
{/if}

<style>
    .board {
        display: flex;
        flex: 1;
        min-height: 0;
        flex-direction: column;
        color: #000;
        font:
            12px/16px Ubuntu,
            sans-serif;
    }
    .settings {
        display: flex;
        align-items: center;
        gap: 0;
        min-height: 18px;
        padding: 0 3px;
        cursor: pointer;
        color: white;
    }
    .settings img {
        width: 15px;
        height: 15px;
        image-rendering: var(--ui-image-rendering);
    }
    nav {
        display: flex;
        flex: none;
        align-items: flex-start;
        padding: 3px 5px 0;
        gap: 5px;
        background: white;
        white-space: nowrap;
        overflow: hidden;
        font-size: 11px;
    }
    nav button {
        padding: 0;
        background: transparent;
        border: 0;
        cursor: pointer;
        color: #1b79ab;
    }
    .body {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        padding: 2px 5px 0;
    }
    h3 {
        display: grid;
        align-items: center;
        flex: none;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        margin: 0;
        color: #a6a6a2;
    }
    .body :global(.forum-list-border) {
        display: flex;
        flex-direction: column;
        min-height: 28px;
        flex: 1;
        padding: 3px;
    }
    .body :global(.forum-viewport) {
        flex: 1;
        width: 100%;
    }
    footer {
        flex: none;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 13px 3px 0 10px;
    }
    footer :global(button) {
        height: 30px;
    }
    footer > :global(button) {
        min-width: 95px;
    }
    .spacer {
        flex: 1;
    }
    .pages {
        display: flex;
        align-items: center;
        gap: 5px;
    }
    .pages :global(button) {
        width: 25px;
        min-width: 25px;
        padding: 0;
    }
    .pages > span {
        width: 45px;
        color: #949491;
        text-align: center;
    }
    .status {
        margin-top: 12px;
        min-height: 21px;
        color: #333;
        text-align: center;
        font-size: 11px;
    }
    @media (max-width: 480px) {
        footer {
            padding: 7px 0 0;
            gap: 3px;
            flex-wrap: wrap;
        }
        footer > :global(button) {
            min-width: 55px;
        }
        .pages {
            gap: 2px;
        }
        .pages > span {
            width: 32px;
        }
        .status {
            margin-top: 3px;
            min-height: 16px;
        }
    }
</style>
