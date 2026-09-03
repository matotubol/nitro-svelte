<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { room } from '#base/core/room/room.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';

    import WiredPickBar from './components/WiredPickBar.svelte';
    import WiredProgramEditor from './components/WiredProgramEditor.svelte';
    import WiredProgramList from './components/WiredProgramList.svelte';
    import WiredStatusStrip from './components/WiredStatusStrip.svelte';
    import WiredVariablesSection from './components/WiredVariablesSection.svelte';
    import { wired } from './wired.state.svelte';
    import { wiredEditorHandler } from './wiredEditor.handler.svelte';

    /*
     * The blueprint editor, docked in ui/DockRail (D-W17). Its window-lifetime packet
     * bridge registers here; the two unasked-for packets are in features/background.
     */
    wiredEditorHandler();

    // The rail is opened from the toolbar, which cannot know whether the room ever
    // answered. Re-asked per room, because programs belong to the room, not the session.
    $effect(() => {
        if (!room.isInRoom || wired.hasListed) return;

        wired.refresh();
    });

    const open = $derived(wired.open);
</script>

<svelte:window
    onkeydown={event => {
        if (event.key === 'Escape' && roomPick.isPicking) roomPick.cancel();
    }}
/>

<div class="wired">
    {#if !room.isInRoom}
        <p class="wired-empty">
            {i18n.t('wired.notinroom', 'Enter a room to edit its wired.')}
        </p>
    {:else}
        {#if roomPick.isPicking}
            <WiredPickBar />
        {/if}

        {#if open}
            <WiredProgramEditor />
        {:else}
            <WiredProgramList />
            <WiredVariablesSection />
            <WiredStatusStrip />
        {/if}
    {/if}
</div>

<style>
    /* the rail's own body: one scrolling column at the panel type size the rest of the
       client uses, so the editor reads as a window of it rather than as a tool bolted on */
    .wired {
        display: flex;
        flex: 1 1 auto;
        min-height: 0;
        flex-direction: column;
        gap: 6px;
        overflow-y: auto;
        padding: 6px;
        font-size: 11px;
    }

    .wired-empty {
        margin: 0;
        padding: 16px 4px;
        color: rgb(255 255 255 / 0.5);
        text-align: center;
    }
</style>
