<script lang="ts">
    import { SecurityLevelEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import { user } from '#base/core/user/user.state.svelte';

    import type { RoomFurniInfo } from '../roomObjectInfo';

    type Props = {
        info: RoomFurniInfo;
        objectId: number;
    };

    const { info, objectId }: Props = $props();

    const canSeeId = $derived(user.securityLevel >= SecurityLevelEnum.Moderator);
</script>

<div class="flex w-48 flex-col gap-1 text-xs">
    {#if info.description}
        <p class="text-white/70">{info.description}</p>
    {/if}
    {#if info.ownerName}
        <p class="text-white/50">
            {i18n.t('furni.owner', 'Owner: %name%', { name: info.ownerName })}
        </p>
    {/if}
    {#if canSeeId}
        <p class="text-white/40">ID: {objectId}</p>
    {/if}
</div>
