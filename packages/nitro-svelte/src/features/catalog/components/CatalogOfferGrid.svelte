<script lang="ts">
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';

    import { catalog } from '../catalog.state.svelte';
    import CatalogOfferTile from './CatalogOfferTile.svelte';
</script>

<div class="h-full min-h-0 p-1">
    <ScrollArea variant={3} class="h-full min-h-0">
        <div class="grid grid-cols-6 content-start items-start gap-1 pr-0.5">
            {#each catalog.visibleOffers as offer (offer.offerId)}
                <CatalogOfferTile {offer} />
            {/each}
        </div>
    </ScrollArea>
</div>
