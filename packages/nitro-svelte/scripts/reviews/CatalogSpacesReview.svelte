<script lang="ts">
    import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { catalog } from '../../src/features/catalog/catalog.state.svelte';
    import {
        toCatalogOffer,
        type CatalogPage,
    } from '../../src/features/catalog/catalogOffer';
    import CatalogSpacesPage from '../../src/features/catalog/layouts/CatalogSpacesPage.svelte';
    const offers = ['wallpaper', 'floor', 'landscape'].flatMap((name, group) => {
        const data = Object.values(furniData.wallItems).find(
            item => item.className === name,
        )!;
        return (group === 2 ? ['1.1', '1.3', '1.4'] : ['101', '110', '201', '301']).map(
            (variant, index) =>
                toCatalogOffer({
                    id: group * 100 + index,
                    localizationId: `${name} ${variant}`,
                    costCredits: 3,
                    costCurrency: 0,
                    costCurrencyType: 0,
                    costSilver: 0,
                    rentable: false,
                    clubLevel: 0,
                    canBundle: true,
                    canGift: false,
                    unknown1: false,
                    previewImage: '',
                    products: [
                        {
                            productType: FurnitureTypeEnum.Wall,
                            spriteId: data.id,
                            extraParam: variant,
                            quantity: 1,
                            isUnique: false,
                            uniqueSize: 0,
                            uniqueRemaining: 0,
                        },
                    ],
                })!,
        );
    });
    const page: CatalogPage = {
        pageId: 123,
        layoutCode: 'spaces_new',
        imageDatas: [],
        textDatas: ['', 'Choose decorations for your room.'],
        offers,
        frontPageItems: [],
        acceptSeasonCurrencyAsCredits: false,
    };
    catalog.activePage = page;
    catalog.isBusy = false;
    function hold() {
        catalog.isBusy = !catalog.isBusy;
        if (catalog.isBusy) catalog.activeOffer = undefined;
    }
</script>

<div class="p-3"><button onclick={hold}>Toggle page loading</button></div>
<div class="relative ml-3 h-[460px] w-[360px] bg-[#ebe9df]">
    <CatalogSpacesPage {page} />
</div>
{#if catalog.confirmation}<p>
        Purchase: {catalog.confirmation.offer.localizationId}; variant: {catalog
            .confirmation.extraParam}
    </p>{/if}
