<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import type { CatalogPage } from '../catalogOffer';
    import { pageText, pageImage } from '../layouts/pageLocalization';
    import { petColors } from '../layouts/petColors';
    import { config } from '#base/runtime/config/config.state.svelte';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';
    import CatalogColorSwatch from './CatalogColorSwatch.svelte';
    import CatalogText from './CatalogText.svelte';

    const { page }: { page: CatalogPage } = $props();
    const offer = $derived(page.offers.at(0));
    const type = $derived(offer?.localizationId.match(/\D(\d+)$/)?.[1]);
    const colors = $derived(type ? (petColors.at(Number(type)) ?? []) : []);
    const teaser = $derived(pageImage(page, 'ctlg_teaserimg_1'));
    const image = $derived(
        teaser && config.getString('asset.urls.catalog')?.replace('%name%', teaser),
    );
    let chosen = $state<number>();
    const selected = $derived(chosen ?? colors[0]);
</script>

<div class="flex h-full flex-col gap-2 px-2">
    <div class="relative grid h-48 place-items-center">
        {#if image}<img
                class="pixel-art max-h-full object-contain"
                src={image}
                alt=""
            />{/if}
        {#if offer}<span class="absolute right-2 bottom-2"
                ><CatalogOfferPrice {offer} /></span
            >{/if}
    </div>
    <label
        ><CatalogText
            text={pageText(page, 'ctlg_text_1') ||
                i18n.t('catalog.pets.name', 'Pet name')}
            textStyle="u_bold"
        />
        <input class="block w-full rounded border bg-white p-1" maxlength="16" />
    </label>
    {#if colors.length}
        <div>
            <CatalogText
                text={pageText(page, 'ctlg_text_2') ||
                    i18n.t('catalog.pets.colour', 'Colour')}
                textStyle="u_bold"
            />
            <div class="flex flex-wrap gap-0.5">
                {#each colors as color, index (index)}
                    {@const hex = '#' + color.toString(16).padStart(6, '0')}
                    <CatalogColorSwatch
                        color={hex}
                        label={hex}
                        selected={selected === color}
                        onclick={() => (chosen = color)}
                    />
                {/each}
            </div>
        </div>
    {/if}
    <label
        ><CatalogText
            text={pageText(page, 'ctlg_text_3') ||
                i18n.t('catalog.pets.breed', 'Breed')}
            textStyle="u_bold"
        />
        <select class="block w-full rounded border p-1" disabled
            ><option>{i18n.t('catalog.pets.no_breeds', 'No breeds supplied')}</option
            ></select
        >
    </label>
    <p role="status">
        <CatalogText
            text={i18n.t(
                'catalog.pets.unavailable',
                'Pet palettes and adoption are unavailable on this hotel.',
            )}
            wrap={15}
        />
    </p>
</div>
