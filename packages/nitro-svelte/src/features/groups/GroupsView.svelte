<script lang="ts">
    import { untrack } from 'svelte';
    import { innerWidth, innerHeight } from 'svelte/reactivity/window';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { socket } from '#base/runtime/net/socket.svelte';
    import { groupLayouts } from './groupLayouts.generated';
    import Button from '#base/ui/controls/Button.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import GroupDetails from './GroupDetails.svelte';
    import GroupEditor from './GroupEditor.svelte';
    import GroupMembers from './GroupMembers.svelte';
    import { groups } from './groups.state.svelte';
    $effect(() => {
        void socket.epoch;
        if (socket.isAuthenticated)
            untrack(() => {
                if (!groups.loading && !groups.pending) groups.retry();
            });
    });
    const isEditor = $derived(groups.page === 'edit' || groups.page === 'create');
    const frame = $derived(
        isEditor
            ? groupLayouts.group_management_window
            : groups.page === 'members'
              ? groupLayouts.guild_members_window
              : groupLayouts.group_info_window,
    );
    const title = $derived(
        groups.page === 'members'
            ? i18n.t('group.members.title', '%groupName% Members', {
                  groupName: groups.detail?.name ?? '',
              })
            : i18n.t('group.window.title', 'Habbo Groups'),
    );
    const width = $derived(Math.min(frame.width, innerWidth.current ?? frame.width));
    let activeEditor = $state<GroupEditor>();
    const finish = () => groups.closeWindow();
</script>

{#key frame}
    <FloatingPanel
        id="groups"
        {title}
        {width}
        variant={3}
        height={frame.height}
        frameTint={frame.color}
        initialX={Math.max(
            0,
            Math.floor(((innerWidth.current ?? frame.width) - width) / 2),
        )}
        initialY={Math.max(
            0,
            Math.floor(((innerHeight.current ?? frame.height) - frame.height) / 2),
        )}
        contentBottomInset={3}
        contentHorizontalInset={0}
        onclose={() => (activeEditor ? activeEditor.requestClose() : finish())}
    >
        <div
            class="group-panel"
            class:editor={isEditor}
            class:detail={groups.page === 'details'}
        >
            {#if groups.actionError}<div
                    role="alert"
                    class="mb-2 rounded border border-[#a87844] bg-[#fff4df] p-2"
                >
                    {groups.actionError}
                </div>{/if}
            {#if groups.loadFailed}
                <div role="status" class="grid gap-2 py-3">
                    <p>
                        {i18n.t(
                            'group.load.failed',
                            'The group information could not be loaded.',
                        )}
                    </p>
                    <Button onclick={() => groups.retry()}
                        >{i18n.t('generic.retry', 'Retry')}</Button
                    >
                </div>
            {:else if groups.loading && (groups.page !== 'members' || !groups.roster)}
                <p role="status" class="py-3">
                    {i18n.t('generic.loading', 'Loading…')}
                </p>
            {:else if groups.page === 'details' && groups.detail}
                {#key groups.guildId}<GroupDetails group={groups.detail} />{/key}
            {:else if groups.page === 'members' && groups.roster}
                <GroupMembers page={groups.roster} />
            {:else if groups.page === 'create' && groups.creation && groups.editor}
                <GroupEditor
                    bind:this={activeEditor}
                    onclose={finish}
                    source={groups.creation}
                    editor={groups.editor}
                />
            {:else if groups.page === 'edit' && groups.edit && groups.editor}
                {#key groups.edit.guildId}<GroupEditor
                        bind:this={activeEditor}
                        onclose={finish}
                        source={groups.edit}
                        editor={groups.editor}
                    />{/key}
            {/if}
            {#if groups.pending}<p role="status" class="sr-only">
                    {i18n.t('group.wait', 'Waiting for the hotel…')}
                </p>{/if}
        </div>
    </FloatingPanel>
{/key}

<style>
    .group-panel {
        font:
            12px/1.35 Ubuntu,
            sans-serif;
        color: #000;
        overflow: hidden;
        height: 100%;
        position: relative;
    }
    .group-panel.detail {
        padding: 10px;
    }
    .group-panel.editor {
        flex: 1;
        min-height: 0;
    }
    .group-panel.editor :global([role='alert']) {
        position: absolute;
        z-index: 3;
        right: 10px;
        bottom: 40px;
        max-width: 240px;
    }
</style>
