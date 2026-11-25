<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import type { OfferFamily } from '../layouts/offerVariants';
    import CatalogColorSwatch from './CatalogColorSwatch.svelte';
    const { family, large = false }: { family: OfferFamily; large?: boolean } =
        $props();
</script>

<div
    class="flex h-full flex-wrap content-start gap-1 overflow-auto p-1"
    role="group"
    aria-label={i18n.t('catalog.choose_colour', 'Choose a colour')}
>
    {#each family.variants as variant (variant.offer.offerId)}
        <CatalogColorSwatch
            {large}
            color={'#' + (variant.color ?? 0xffffff).toString(16).padStart(6, '0')}
            label={variant.offer.name}
            selected={catalog.activeOffer === variant.offer}
            disabled={catalog.isBusy}
            onclick={() => catalog.selectOffer(variant.offer)}
        />
    {/each}
</div>
