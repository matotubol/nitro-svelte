<script lang="ts">
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';
    import ItemTile from '#base/ui/surfaces/ItemTile.svelte';
    import Tooltip from '#base/ui/overlays/Tooltip.svelte';
    import { badgeName } from '../inventoryBadge';
    import type { InventoryBadge } from '../inventoryBadge';
    import { inventoryBadges } from '../inventoryBadges.state.svelte';
    const { badge }: { badge: InventoryBadge } = $props();
    const selected = $derived(inventoryBadges.selectedCode === badge.code);
</script>

<Tooltip text={badgeName(badge.code)}>
    <button
        type="button"
        class="relative block size-[42px] cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2"
        aria-label={badgeName(badge.code)}
        aria-pressed={selected}
        onclick={() => inventoryBadges.select(badge.code)}
    >
        <ItemTile {selected} tint={badge.unseen ? '#9ccb65' : '#cccccc'}>
            <BadgeImage code={badge.code} />
        </ItemTile>
    </button>
</Tooltip>
