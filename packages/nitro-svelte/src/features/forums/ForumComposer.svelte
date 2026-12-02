<script lang="ts">
    import type { ForumDataMessageType } from '@nitrodevco/nitro-packets';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { forumHelpLink } from './forumText';
    import ForumLabel from './ForumLabel.svelte';
    import { followLink } from '#base/features/navigation/api';
    import ForumDialog from './ForumDialog.svelte';
    import { forums } from './forums.state.svelte';
    import { forumLayouts } from './forumLayouts.generated';
    const {
        forum,
        draft,
        threadTitle,
        busy,
        origin,
    }: {
        forum: ForumDataMessageType;
        draft: NonNullable<typeof forums.draft>;
        threadTitle: string;
        busy: boolean;
        origin: { x: number; y: number };
    } = $props();
    const r = forumLayouts.compose.regions;
    const help = $derived(forumHelpLink());
    const validation = $derived(
        !draft.threadId && draft.subject.trim().length <= 10
            ? i18n.t(
                  'groupforum.compose.subject_too_short',
                  'The subject must contain at least 11 characters.',
              )
            : draft.text.trim().length <= 10
              ? i18n.t(
                    'groupforum.compose.message_too_short',
                    'The message must contain at least 11 characters.',
                )
              : '',
    );
    const close = () => {
        forums.draft = null;
    };
</script>

<ForumDialog
    kind="compose"
    title={i18n.t('groupforum.compose.window_title', 'Composing Group Forum Message')}
    {forum}
    {origin}
    onclose={close}
>
    <form
        onsubmit={event => {
            event.preventDefault();
            if (!busy && !validation) forums.submitPost();
        }}
    >
        <label class="subject"
            ><span class="bar"
                ><ForumLabel
                    inline
                    region={r['thread_subject_container/thread_subject_header']}
                    text={draft.threadId
                        ? i18n.t(
                              'groupforum.compose.subject_replying_to',
                              'Replying to',
                          )
                        : i18n.t('groupforum.compose.subject', 'Thread subject')}
                /></span
            >
            {#if draft.threadId}<input value={threadTitle} disabled />{:else}<input
                    bind:value={draft.subject}
                    required
                    maxlength={120}
                    disabled={busy}
                />{/if}
        </label>
        <div class="body">
            <label
                ><span class="bar"
                    ><ForumLabel
                        inline
                        region={r['message_text_container/message_text_header']}
                        text={i18n.t('groupforum.compose.message', 'Message')}
                    /></span
                >
                <textarea
                    bind:value={draft.text}
                    required
                    maxlength={4000}
                    disabled={busy}
                    style:height={r['message_text_container/message_text'].height +
                        'px'}
                ></textarea>
            </label>
            {#if help}<button
                    type="button"
                    class="help"
                    onclick={() => {
                        followLink(help.link);
                    }}
                    ><ForumLabel
                        inline
                        region={r['message_text_container/formatting_help']}
                        text={help.text}
                    /></button
                >{/if}
        </div>
        <footer>
            <Button family="containerButton" variant={3} tint="#dddddd" onclick={close}
                ><ForumLabel
                    inline
                    region={r['cancel_btn/cancel_btn_label']}
                    text={i18n.t('groupforum.compose.cancel', 'Cancel')}
                /></Button
            >
            <Button
                family="containerButton"
                variant={3}
                tint="#0a9bc5"
                type="submit"
                disabled={busy || Boolean(validation)}
                ><ForumLabel
                    inline
                    region={r['post_btn/send_message_label']}
                    text={i18n.t('groupforum.compose.post', 'Post')}
                /></Button
            >
        </footer>
        <p role="status">
            <ForumLabel
                center
                region={r.status_text}
                text={busy
                    ? i18n.t('groupforum.compose.posting', 'Posting...')
                    : forums.refusalMessage ||
                      validation ||
                      i18n.t(
                          'groupforum.compose.reply_hint',
                          'Hint: you can reply to multiple messages at once!',
                      )}
            />
        </p>
    </form>
</ForumDialog>

<style>
    form {
        display: flex;
        flex-direction: column;
        padding: 8px 5px 4px;
    }
    .subject {
        display: block;
        height: 49px;
    }
    .bar {
        display: block;
        height: 21px;
        padding: 1px;
        background: #227aad;
        color: #eee;
    }
    .body {
        position: relative;
    }
    label {
        display: block;
    }
    input,
    textarea {
        display: block;
        width: 100%;
        background: white;
        color: black;
        border: 0;
        outline-offset: -2px;
        font-family: Ubuntu, sans-serif;
    }
    input {
        height: 22px;
        padding: 0 2px;
        font-size: 16px;
    }
    input:disabled {
        color: #666;
    }
    textarea {
        min-height: 90px;
        resize: none;
        scrollbar-width: none;
        padding: 4px;
        font-size: 12px;
        line-height: 14px;
    }
    .help {
        position: absolute;
        right: 4px;
        top: 4px;
        cursor: pointer;
    }
    footer {
        display: flex;
        justify-content: space-between;
        gap: 6px;
        padding: 13px 25px 0;
    }
    footer :global(button) {
        width: 120px;
        height: 30px;
    }
    p {
        margin: 14px 10px 0;
        padding: 0;
        text-align: center;
        font-size: 11px;
    }
</style>
