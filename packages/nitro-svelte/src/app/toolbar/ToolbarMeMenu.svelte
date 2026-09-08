<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { toolbar } from './toolbar.state.svelte';

    import ToolbarMenu from './ToolbarMenu.svelte';
    import ToolbarMenuButton from './ToolbarMenuButton.svelte';

    type Props = { id: string; ref?: HTMLElement };

    let { id, ref = $bindable() }: Props = $props();
</script>

<ToolbarMenu {id} bind:ref label={i18n.t('widget.memenu.title', 'Me')}>
    <ToolbarMenuButton
        icon="icon-me-profile"
        label={i18n.t('widget.memenu.profile', 'Profile')}
    />
    <ToolbarMenuButton
        icon="icon-me-rooms"
        label={i18n.t('widget.memenu.myrooms', 'My Rooms')}
    />
    <ToolbarMenuButton
        icon="icon-me-clothing"
        label={i18n.t('widget.memenu.myclothes', 'My Clothes')}
        onclick={() => {
            windows.show('avatarEditor');
            toolbar.closeMenu();
        }}
    />
    <ToolbarMenuButton
        icon="icon-me-forums"
        label={i18n.t('widget.memenu.forums', 'Forums')}
    />
    <ToolbarMenuButton
        icon="icon-me-collectibles"
        label={i18n.t('memenu.collectibles', 'Collectibles')}
    />
</ToolbarMenu>
