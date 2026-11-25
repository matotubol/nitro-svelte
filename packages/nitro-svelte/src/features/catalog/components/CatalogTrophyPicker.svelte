<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import type { OfferFamily } from '../layouts/offerVariants';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    const { families }: { families: readonly OfferFamily[] } = $props();
    const current = $derived(
        families.findIndex(f => f.variants.some(v => v.offer === catalog.activeOffer)),
    );
    function step(delta: number) {
        const group = families.at(
            (current + delta + families.length) % families.length,
        );
        if (!group) return;
        const order = families[current]?.variants.find(
            v => v.offer === catalog.activeOffer,
        )?.order;
        catalog.selectOffer(
            group.variants.find(v => v.order === order)?.offer ?? group.first,
        );
    }
</script>

<div class="flex h-full flex-col items-center justify-end gap-1">
    {#if catalog.activeOffer}
        <CatalogProductIcon product={catalog.activeOffer.product} size={64} />
        <CatalogText text={catalog.activeOffer.name} textStyle="u_bold" center />
    {/if}
    {#if families.length > 1}
        <div class="flex gap-8">
            <Button
                variant={3}
                class="size-7"
                aria-label={i18n.t('previous', 'Previous model')}
                disabled={catalog.isBusy}
                onclick={() => step(-1)}>◀</Button
            >
            <Button
                variant={3}
                class="size-7"
                aria-label={i18n.t('next', 'Next model')}
                disabled={catalog.isBusy}
                onclick={() => step(1)}>▶</Button
            >
        </div>
    {/if}
</div>
