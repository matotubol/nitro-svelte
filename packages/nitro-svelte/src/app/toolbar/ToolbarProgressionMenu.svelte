<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { toolbar } from './toolbar.state.svelte';

    import ToolbarMenu from './ToolbarMenu.svelte';
    import ToolbarMenuButton from './ToolbarMenuButton.svelte';

    type Props = { id: string; ref?: HTMLElement };

    let { id, ref = $bindable() }: Props = $props();
</script>

<ToolbarMenu {id} bind:ref label={i18n.t('widget.progmenu.title', 'Progress')}>
    <ToolbarMenuButton
        icon="icon-progression-daily-tasks"
        label={i18n.t('widget.progmenu.dailytasks', 'Daily Tasks')}
    />
    <ToolbarMenuButton
        icon="icon-progression-tasks"
        label={i18n.t('widget.progmenu.quests', 'Quests')}
    />
    <ToolbarMenuButton
        icon="icon-progression-achievements"
        onclick={() => {
            windows.show('achievements');
            toolbar.closeMenu();
        }}
        label={i18n.t('widget.progmenu.achievements', 'Achievements')}
    />
    <ToolbarMenuButton
        icon="icon-progression-leaderboard"
        label={i18n.t('widget.progmenu.leaderboards', 'Leaderboards')}
    />
    <ToolbarMenuButton
        icon="icon-progression-introduction"
        label={i18n.t('widget.progmenu.introduction', 'Introduction')}
    />
</ToolbarMenu>
