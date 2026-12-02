<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';

    import ToolbarMenu from './ToolbarMenu.svelte';
    import ToolbarMenuButton from './ToolbarMenuButton.svelte';

    const { id }: { id: string } = $props();
</script>

<ToolbarMenu
    {id}
    menu="progressionMenu"
    label={i18n.t('widget.progmenu.title', 'Progression')}
>
    {#if config.getBoolean('dailytasks.enabled')}
        <ToolbarMenuButton
            item="dailytasks"
            icon="icon-progression-daily-tasks"
            label="Daily Tasks"
        />
    {/if}
    {#if !config.getBoolean('toolbar.hide.quests')}
        <ToolbarMenuButton item="quests" icon="icon-progression-tasks" label="Quests" />
    {/if}
    <ToolbarMenuButton
        item="achievements"
        icon="icon-progression-achievements"
        onclick={() => windows.show('achievements')}
        label="Achievements"
    />
    <ToolbarMenuButton
        item="leaderboards"
        icon="icon-progression-leaderboard"
        label="Leaderboards"
    />
    <ToolbarMenuButton
        item="introduction"
        icon="icon-progression-introduction"
        label="Introduction"
    />
</ToolbarMenu>
