<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { CATALOG_MAX_PURCHASE_QUANTITY, catalog } from '../catalog.state.svelte';
    import CatalogText from './CatalogText.svelte';

    const { compact = false }: { compact?: boolean } = $props();
    let text = $derived(String(catalog.quantity));
    const label = $derived(i18n.t('catalog.bundlewidget.quantity'));

    function commit() {
        catalog.setQuantity(/^\d+$/.test(text) ? Number(text) : 1);
        text = String(catalog.quantity);
    }
</script>

<div class="flex h-[25px] shrink-0 items-center gap-1">
    {#if !compact}<CatalogText text={label} color="#666666" />{/if}
    <Border variant={0} class="grid h-[25px] w-[30px] place-items-center">
        <input
            class="h-[19px] w-6 border-0 bg-transparent p-0 text-center text-xs text-black focus-visible:outline-[#418db0]"
            type="text"
            inputmode="numeric"
            maxlength={String(CATALOG_MAX_PURCHASE_QUANTITY).length}
            aria-label={label}
            bind:value={text}
            onblur={commit}
            onkeydown={event => {
                if (event.key === 'Enter') event.currentTarget.blur();
            }}
        />
    </Border>
    <div class="grid h-6 w-[14px] grid-rows-2">
        {#each [1, -1] as step (step)}
            <button
                type="button"
                class="grid cursor-pointer place-items-center disabled:cursor-default disabled:opacity-35"
                aria-label={step > 0 ? i18n.t('generic.more') : i18n.t('generic.less')}
                disabled={step > 0
                    ? catalog.quantity >= CATALOG_MAX_PURCHASE_QUANTITY
                    : catalog.quantity <= 1}
                onclick={() => catalog.setQuantity(catalog.quantity + step)}
            >
                <span
                    class="habbo-icon brightness-0 {step > 0
                        ? 'icon-tri-arrow-up'
                        : 'icon-tri-arrow-down'}"
                    aria-hidden="true"
                ></span>
            </button>
        {/each}
    </div>
    {#if catalog.quantity > 1 && !compact}
        <img
            src="/assets/flash/catalog/catalogue_bundle_star.png"
            width="25"
            height="25"
            alt=""
        />
    {/if}
</div>
