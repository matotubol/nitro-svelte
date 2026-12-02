<script lang="ts">
    import { groups } from './groups.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    const {
        guildId,
        playerId,
        name,
    }: { guildId: number; playerId: number; name: string } = $props();
    $effect(() => groups.requestFurnitureCount(guildId, playerId));
    const count = $derived(
        groups.furnitureCount?.guildId === guildId &&
            groups.furnitureCount.playerId === playerId
            ? groups.furnitureCount.count
            : undefined,
    );
</script>

{#if count !== undefined}
    <p>
        {i18n.t(
            'group.hq.furni.return.count',
            '%user% has %amount% items in the group homeroom.',
            { user: name, amount: String(count) },
        )}
    </p>
{/if}
{#if count !== 0}
    <p>
        {i18n.t(
            'group.hq.furni.return',
            'Their homeroom furniture will be returned to their inventory.',
        )}
    </p>
{/if}
