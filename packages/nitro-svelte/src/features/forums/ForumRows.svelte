<script lang="ts">
    import { AvatarGenderType, GuildForumState } from '@nitrodevco/nitro-api';
    import { GroupBadge } from '#base/features/groups';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import { forumLayouts } from './forumLayouts.generated';
    import { forums } from './forums.state.svelte';
    import ForumBody from './ForumBody.svelte';
    import ForumLabel from './ForumLabel.svelte';
    import { canSeeContent, forumAge, rowDetails } from './forumText';
    const route = $derived(forums.route),
        forum = $derived(forums.forum);
    const busy = $derived(Boolean(forums.pending));
    const fr = forumLayouts.forumRow.regions,
        tr = forumLayouts.threadRow.regions,
        mr = forumLayouts.messageRow.regions;
    const asset = (name: string) => '/assets/flash/forums/forum_' + name + '.png';
</script>

{#snippet counts(total: number, unread: number, kind: 'forumRow' | 'threadRow')}
    {@const region = forumLayouts[kind].regions}
    <span class="counts" style:width={region.unread_texts_container.width + 'px'}>
        <ForumLabel
            region={region['unread_texts_container/messages1']}
            bold={unread > 0}
            text={rowDetails(
                'groupforum.view.thread_details1',
                '%total_messages% messages',
                { total_messages: String(total), new_messages: String(unread) },
            )}
        />
        <ForumLabel
            region={region['unread_texts_container/messages2']}
            bold={unread > 0}
            text={rowDetails(
                'groupforum.view.thread_details2',
                '%new_messages% unread',
                { total_messages: String(total), new_messages: String(unread) },
            )}
        />
    </span>
{/snippet}
{#snippet icon(name: string, label: string, click: () => void, styleClass = '')}
    <button
        type="button"
        class={'tool ' + styleClass}
        title={label}
        aria-label={label}
        onclick={click}
        disabled={busy}><img src={asset(name)} alt="" /></button
    >
{/snippet}
{#if route.page === 'directory'}
    {#each forums.directory?.forums ?? [] as row (row.groupId)}
        <button
            type="button"
            class="row directory"
            style:height={forumLayouts.forumRow.height + 'px'}
            onclick={() => forums.openForum(row.groupId)}
        >
            <span class="badge"><GroupBadge code={row.icon} /></span>
            <span class="copy"
                ><ForumLabel
                    region={fr['texts_container/header_region/header']}
                    bold={row.unreadMessages > 0}
                    text={row.name}
                    truncate
                />
                <ForumLabel
                    region={fr['texts_container/details']}
                    truncate
                    text={rowDetails(
                        'groupforum.view.forum_details',
                        'Score %rating%, last message by %last_author_name% %update_time%',
                        {
                            rating: String(row.leaderboardScore),
                            last_author_id: String(row.lastMessageAuthorId),
                            last_author_name: row.lastMessageAuthorName,
                            update_time: forumAge(row.lastMessageSecondsAgo),
                        },
                    )}
                />
            </span>
            {@render counts(row.totalMessages, row.unreadMessages, 'forumRow')}
        </button>
    {/each}
{:else if route.page === 'threads'}
    {#each forums.topics?.threads ?? [] as thread (thread.threadId)}
        {@const visible = canSeeContent(thread.state, forum)}
        {@const moderate = Boolean(forum && !forum.moderateError && visible)}
        <div
            class="row"
            class:hiddenAdmin={thread.state === GuildForumState.HiddenByAdmin}
            class:hiddenStaff={thread.state === GuildForumState.HiddenByStaff}
            style:height={forumLayouts.threadRow.height + 'px'}
        >
            <div class="switches">
                {#if moderate}{@render icon(
                        thread.isLocked ? 'forum_locked' : 'forum_unlocked',
                        thread.isLocked ? 'Unlock topic' : 'Lock topic',
                        () => forums.changeThread(thread, 'lock'),
                    )}
                    {@render icon(
                        thread.isSticky ? 'forum_pinned' : 'forum_unpinned',
                        thread.isSticky ? 'Unpin topic' : 'Pin topic',
                        () => forums.changeThread(thread, 'pin'),
                    )}
                {:else}
                    {#if thread.isLocked}<img
                            src={asset('forum_locked')}
                            alt="Locked"
                        />{/if}
                    {#if thread.isSticky}<img
                            src={asset('forum_pinned')}
                            alt="Pinned"
                        />{/if}
                {/if}
            </div>
            <button
                type="button"
                class="topic"
                disabled={!visible}
                onclick={() => {
                    if (forum) forums.openThread(forum.groupId, thread);
                }}
            >
                <span class="copy"
                    ><ForumLabel
                        region={tr['texts_container/header_region/header']}
                        bold={thread.unreadMessages > 0}
                        truncate
                        text={visible
                            ? thread.subject || '(No Subject)'
                            : rowDetails(
                                  thread.state === GuildForumState.HiddenByStaff
                                      ? 'groupforum.view.thread_hidden_by_staff'
                                      : 'groupforum.view.thread_hidden_by_admin',
                                  'Thread hidden by %admin_name%',
                                  { admin_name: thread.moderatorName },
                              )}
                    />
                    <ForumLabel
                        region={tr['texts_container/details']}
                        truncate
                        text={rowDetails(
                            'groupforum.view.thread_details',
                            'By %thread_author_name% %creation_time%, last message by %last_author_name% %update_time%',
                            {
                                thread_author_id: String(thread.authorId),
                                thread_author_name: thread.authorName,
                                last_author_id: String(thread.lastMessageAuthorId),
                                last_author_name: thread.lastMessageAuthorName,
                                creation_time: forumAge(thread.createdSecondsAgo),
                                update_time: forumAge(thread.lastMessageSecondsAgo),
                            },
                        )}
                    />
                </span>
                {@render counts(
                    thread.totalMessages,
                    thread.unreadMessages,
                    'threadRow',
                )}
            </button>
            {#if moderate}{@render icon(
                    thread.state > 1 ? 'forum_unhide' : 'forum_hide',
                    thread.state > 1 ? 'Restore topic' : 'Hide topic',
                    () => forums.changeThread(thread, 'visibility'),
                    'moderate',
                )}{/if}
        </div>
    {/each}
{:else}
    {#each forums.posts?.messages ?? [] as post (post.messageId)}
        {@const visible = canSeeContent(post.state, forum)}
        <article
            class:newPost={post.messageIndex >=
                route.thread.totalMessages - route.thread.unreadMessages}
            class:hiddenAdmin={post.state === GuildForumState.HiddenByAdmin}
            class:hiddenStaff={post.state === GuildForumState.HiddenByStaff}
        >
            <div class="postbar">
                <time
                    ><ForumLabel
                        region={mr['texts_container/date']}
                        inline
                        text={forumAge(post.createdSecondsAgo)}
                    /></time
                >
                <span class="number"
                    ><ForumLabel
                        region={mr['texts_container/itemlist_horizontal2/reply_num']}
                        inline
                        text={'#' + (post.messageIndex + 1)}
                    /></span
                >
                {#if forum && !forum.moderateError && visible}{@render icon(
                        post.state > 1 ? 'forum_unhide' : 'forum_hide',
                        post.state > 1 ? 'Restore post' : 'Hide post',
                        () => forums.changeMessage(post),
                        'moderate',
                    )}{/if}
                {#if forum && !forum.postMessageError && (!route.thread.isLocked || !forum.moderateError) && visible}{@render icon(
                        'reply',
                        'Reply with quote',
                        () => forums.beginPost(post),
                        'reply',
                    )}{/if}
            </div>
            <div class="postbody">
                <div
                    class="author"
                    style:width={mr['msg_container/avatar_image'].width + 'px'}
                >
                    <div
                        class="avatar"
                        style:left={mr['msg_container/avatar_image/avatar_widget'].x +
                            'px'}
                        style:top={mr['msg_container/avatar_image/avatar_widget'].y +
                            'px'}
                    >
                        <AvatarImage
                            figure={post.authorFigure}
                            gender={AvatarGenderType.Unisex}
                            direction={2}
                            crop="imager"
                            frame={{
                                width: mr['msg_container/avatar_image/avatar_widget']
                                    .width,
                                height: mr['msg_container/avatar_image/avatar_widget']
                                    .height,
                            }}
                        />
                    </div>
                    <div class="name">
                        <ForumLabel
                            region={mr['msg_container/avatar_image/author']}
                            text={post.authorName}
                            truncate
                        />
                    </div>
                    <div class="postcount">
                        <ForumLabel
                            region={mr['msg_container/avatar_image/author_post_count']}
                            text={post.authorPostCount +
                                ' ' +
                                i18n.t('messageboard.messages', 'posts')}
                        />
                    </div>
                </div>
                <div class="message">
                    {#if visible}<ForumBody text={post.text} />{:else}<ForumLabel
                            region={mr[
                                'msg_container/message_text_container/message_text'
                            ]}
                            text={rowDetails(
                                post.state === GuildForumState.HiddenByStaff
                                    ? 'groupforum.view.message_hidden_by_staff'
                                    : 'groupforum.view.message_hidden_by_admin',
                                'Message hidden by %admin_name%',
                                { admin_name: post.moderatorName },
                            )}
                        />{/if}
                </div>
            </div>
        </article>
    {/each}
{/if}

<style>
    .row {
        display: flex;
        width: calc(100% - 2px);
        gap: 1px;
        align-items: stretch;
        padding: 0;
        margin: 0;
        border: 0;
        color: #000;
        background: #eefeff;
        text-align: left;
    }
    .row:nth-child(even) {
        background: #b2e6fa;
    }
    .row.hiddenAdmin {
        background: #aaa;
    }
    .row.hiddenStaff {
        background: #ffb0a5;
    }
    .topic {
        display: flex;
        flex: 1;
        min-width: 0;
        gap: 1px;
        text-align: left;
        border: 0;
        padding: 0;
        background: transparent;
        color: inherit;
    }
    .directory,
    .topic {
        cursor: pointer;
    }
    .topic:disabled {
        cursor: default;
    }
    .badge {
        display: grid;
        place-items: center;
        flex: 0 0 41px;
    }
    .copy {
        display: grid;
        grid-template-rows: 16px 16px;
        align-items: center;
        flex: 1;
        min-width: 0;
        overflow: hidden;
    }
    .counts {
        display: grid;
        grid-template-rows: 15px 20px;
        align-items: center;
        flex: none;
        overflow: hidden;
        text-align: left;
    }
    .switches {
        display: flex;
        flex: none;
        flex-direction: column;
        align-items: center;
        width: 20px;
    }
    .tool {
        display: grid;
        place-items: center;
        cursor: pointer;
        border: 0;
        padding: 0;
        background: transparent;
    }
    img {
        image-rendering: var(--ui-image-rendering);
    }
    .switches .tool {
        width: 20px;
        height: 20px;
    }
    .tool:disabled {
        opacity: 0.5;
    }
    .moderate {
        background: #de4537;
        width: 25px;
    }
    .reply {
        background: #45a3d9;
        width: 22px;
    }
    article {
        width: calc(100% - 2px);
        margin: 0;
        background: #fff;
        --author: #c6eff9;
    }
    article.newPost {
        background: #fff4d9;
    }
    article.hiddenAdmin {
        background: #e9e9e0;
        --author: #d7d7cf;
    }
    article.hiddenStaff {
        background: #ffc6ba;
        --author: #ffdfd2;
    }
    .postbar {
        background: #227aad;
        height: 26px;
        display: flex;
        align-items: stretch;
        color: #eee;
    }
    .postbar time {
        padding-top: 4px;
        flex: 1;
    }
    .number {
        align-self: center;
        margin-right: 3px;
    }
    .postbar .moderate {
        width: 22px;
    }
    .postbody {
        display: flex;
        min-height: 100px;
    }
    .author {
        position: relative;
        overflow: hidden;
        flex: none;
        background: var(--author);
    }
    .avatar {
        position: absolute;
        pointer-events: none;
    }
    .name,
    .postcount {
        position: absolute;
        left: 2px;
        right: 2px;
        height: 20px;
        overflow: hidden;
    }
    .name {
        top: 5px;
    }
    .postcount {
        top: 23px;
    }
    .message {
        min-width: 0;
        flex: 1;
        padding: 4px 4px 4px 8px;
        overflow-wrap: anywhere;
    }
</style>
