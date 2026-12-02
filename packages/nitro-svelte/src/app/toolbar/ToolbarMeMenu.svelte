<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { openMyRooms } from '#base/features/navigator/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { openForumDirectory } from '#base/features/forums/api';
    import { openProfile, user } from '#base/features/user/api';

    import ToolbarMenu from './ToolbarMenu.svelte';
    import ToolbarMenuButton from './ToolbarMenuButton.svelte';

    const { id }: { id: string } = $props();
</script>

<ToolbarMenu {id} menu="meMenu" label={i18n.t('widget.memenu.title', 'Me')}>
    {#if config.getBoolean('guides.enabled') && user.hasPerk('USE_GUIDE_TOOL')}
        <ToolbarMenuButton item="guide" icon="icon-me-helper-tool" label="Guide" />
    {/if}
    {#if config.getBoolean('talent.track.enabled')}
        <ToolbarMenuButton item="talents" icon="icon-me-talents" label="Talents" />
    {/if}
    <ToolbarMenuButton
        item="profile"
        icon="icon-me-profile"
        label="Profile"
        onclick={() => openProfile(user.userId)}
    />
    <ToolbarMenuButton
        item="rooms"
        icon="icon-me-rooms"
        label="My Rooms"
        onclick={openMyRooms}
    />
    <ToolbarMenuButton
        item="clothes"
        icon="icon-me-clothing"
        label="Change Looks"
        onclick={() => windows.show('avatarEditor')}
    />
    <ToolbarMenuButton
        item="forums"
        icon="icon-me-forums"
        label="Forums"
        onclick={openForumDirectory}
    />
    {#if config.getBoolean('classic.collectibles.hub.enabled') && config.getBoolean('collectibles.hub.enabled')}
        <ToolbarMenuButton
            item="collectibles"
            icon="icon-me-collectibles"
            label="Collectibles"
        />
    {/if}
</ToolbarMenu>
