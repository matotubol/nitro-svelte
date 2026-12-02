<script lang="ts">
    import { config } from '#base/runtime/config/config.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { openGroup } from './api';
    import { groupRoom } from './groupRoom.state.svelte';
    import { groups } from './groups.state.svelte';
    import GroupRoomBanner from './GroupRoomBanner.svelte';
</script>

{#if groupRoom.detail && config.values['groupRoomInfo.enabled'] !== false}
    {@const group = groupRoom.detail}
    {#key group.guildId}
        <GroupRoomBanner
            {group}
            pending={!!groups.pending}
            oninfo={() => openGroup(group.guildId)}
            onmanage={() => {
                if (!group.isOwner) return;
                groups.openSettings(group);
                windows.show('groups');
            }}
            onjoin={() => groups.join(group, true)}
        />
    {/key}
{/if}
