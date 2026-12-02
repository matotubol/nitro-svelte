<script lang="ts">
    import { GuildForumPermission } from '@nitrodevco/nitro-api';
    import type {
        ForumDataMessageType,
        UpdateForumSettingsComposerType,
    } from '@nitrodevco/nitro-packets';
    import { untrack } from 'svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import RadioButton from '#base/ui/controls/RadioButton.svelte';
    import ForumLabel from './ForumLabel.svelte';
    import ForumDialog from './ForumDialog.svelte';
    import { forumLayouts } from './forumLayouts.generated';

    const {
        forum,
        busy,
        origin,
        onsave,
        oncancel,
    }: {
        forum: ForumDataMessageType;
        busy: boolean;
        origin: { x: number; y: number };
        onsave: (settings: UpdateForumSettingsComposerType) => void;
        oncancel: () => void;
    } = $props();
    const settings = $state(
        untrack(() => ({
            groupId: forum.groupId,
            readPermission: forum.readPermission,
            postMessagePermission: forum.postMessagePermission,
            postThreadPermission: forum.postThreadPermission,
            moderatePermission: forum.moderatePermission,
        })),
    );
    const r = forumLayouts.settings.regions;
    const fields = [
        ['readPermission', 'read_label', 'Who can read the forum?'],
        ['postMessagePermission', 'post_message_label', 'Who can post replies?'],
        ['postThreadPermission', 'post_thread_label', 'Who can start discussions?'],
        ['moderatePermission', 'moderate_label', 'Who can moderate the forum?'],
    ] as const;
    type Key = (typeof fields)[number][0];
    const levels = [
        ['all', 'Everyone'],
        ['group_members', 'Group members'],
        ['group_admins', 'Group admins'],
        ['owner', 'Only me'],
    ] as const;
    const minimum = (key: Key) =>
        key === 'postThreadPermission'
            ? settings.postMessagePermission
            : key === 'postMessagePermission'
              ? settings.readPermission
              : key === 'moderatePermission'
                ? GuildForumPermission.Admins
                : GuildForumPermission.Everybody;
    function choose(key: Key, value: GuildForumPermission) {
        settings[key] = value;
        settings.postMessagePermission = Math.max(
            settings.readPermission,
            settings.postMessagePermission,
        );
        settings.postThreadPermission = Math.max(
            settings.postMessagePermission,
            settings.postThreadPermission,
        );
    }
</script>

<ForumDialog
    kind="settings"
    title={i18n.t('groupforum.settings.window_title', 'Forum settings')}
    {forum}
    {origin}
    onclose={oncancel}
>
    <form
        onsubmit={event => {
            event.preventDefault();
            if (!busy) onsave(settings);
        }}
    >
        {#each fields as [key, label, fallback] (key)}
            <fieldset>
                <legend
                    ><ForumLabel
                        region={r['container4/label1']}
                        inline
                        text={i18n.t('groupforum.permissions.' + label, fallback)}
                    /></legend
                >
                {#each levels as [suffix, caption], level (suffix)}
                    {#if (key !== 'readPermission' || level <= GuildForumPermission.Admins) && (key !== 'moderatePermission' || level >= GuildForumPermission.Admins)}
                        {@const text = i18n.t(
                            'groupforum.permissions.option_' + suffix,
                            caption,
                        )}
                        <RadioButton
                            name={key}
                            value={level}
                            selected={settings[key]}
                            label={text}
                            disabled={busy || level < minimum(key)}
                            onchange={(value: number) => choose(key, value)}
                        >
                            <ForumLabel region={r['container4/label0']} inline {text} />
                        </RadioButton>
                    {/if}
                {/each}
            </fieldset>
        {/each}
        <footer style:--button-width={r.cancel_btn.width + 'px'}>
            <Button
                family="containerButton"
                variant={3}
                tint={r.cancel_btn.color}
                onclick={oncancel}
                ><ForumLabel
                    inline
                    region={r['cancel_btn/label1']}
                    text={i18n.t('groupforum.settings.cancel', 'Cancel')}
                /></Button
            >
            <Button
                family="containerButton"
                variant={3}
                tint="#0a9bc5"
                type="submit"
                disabled={busy}
                ><ForumLabel
                    inline
                    region={r['ok_btn/label1']}
                    text={i18n.t('groupforum.settings.ok', 'OK')}
                /></Button
            >
        </footer>
    </form>
</ForumDialog>

<style>
    form {
        padding: 12px 5px 4px;
    }
    fieldset {
        padding: 0 3px;
        border: 0;
        margin: 0 0 10px;
    }
    fieldset:last-of-type {
        margin-bottom: 8px;
    }
    legend {
        height: 20px;
        display: flex;
        align-items: flex-start;
        padding: 0;
    }
    fieldset :global(label) {
        margin-left: 20px;
        height: 20px;
    }
    footer {
        display: flex;
        justify-content: space-between;
        gap: 6px;
        padding: 0 25px;
    }
    footer :global(button) {
        width: var(--button-width);
        height: 30px;
    }
</style>
