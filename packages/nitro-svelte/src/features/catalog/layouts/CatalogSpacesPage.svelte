<script lang="ts">
    import CatalogText from '../components/CatalogText.svelte';
    import { untrack } from 'svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import Layout from '#base/ui/layout/Layout.svelte';
    import GroupTabs from '#base/ui/controls/GroupTabs.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ProductRoomPreview from '#base/ui/room/ProductRoomPreview.svelte';
    import { catalog } from '../catalog.state.svelte';
    import {
        CatalogSpaces,
        spaceGroup,
        type SpaceGroup,
    } from '../catalogSpaces.svelte';
    import type { CatalogLayoutProps } from './catalogPageRenderer';
    import { catalogSpacesLayout } from './catalogSpacesLayout';
    import CatalogOfferGrid from '../components/CatalogOfferGrid.svelte';
    import CatalogPurchase from '../components/CatalogPurchase.svelte';
    import CatalogPageInfo from '../components/CatalogPageInfo.svelte';

    const { page }: CatalogLayoutProps = $props();
    const spaces = $derived.by(() => {
        const currentPage = page;
        return untrack(() => new CatalogSpaces(currentPage));
    });
    const windowItem = $derived(
        Object.values(furniData.wallItems).find(
            item => item.className === 'ads_twi_windw',
        ),
    );
    const content = $derived(
        !catalog.isBusy && catalog.activeOffer
            ? spaces.preview(windowItem?.id)
            : undefined,
    );
    const offers = $derived(
        catalog.visibleOffers.filter(offer => spaceGroup(offer) === spaces.group),
    );
    const tabs = $derived([
        {
            id: 'wallpaper' as const,
            label: i18n.t('catalog.spaces.tab.walls', 'Walls'),
        },
        { id: 'floor' as const, label: i18n.t('catalog.spaces.tab.floors', 'Floors') },
        {
            id: 'landscape' as const,
            label: i18n.t('catalog.spaces.tab.views', 'Views'),
        },
    ]);

    $effect(() => {
        const current = spaces;
        untrack(() => {
            if (
                catalog.activeOffer &&
                current.page.offers.includes(catalog.activeOffer) &&
                spaceGroup(catalog.activeOffer)
            )
                current.select(catalog.activeOffer);
            else {
                const initial = current.selected[current.group];
                if (initial) catalog.selectOffer(initial);
            }
        });
    });
    $effect(() => {
        const offer = catalog.activeOffer;
        if (offer) untrack(() => spaces.select(offer));
    });
    function selectGroup(group: SpaceGroup): void {
        if (catalog.isBusy) return;
        spaces.group = group;
        const offer = spaces.selected[group];
        if (offer) catalog.selectOffer(offer);
        else catalog.activeOffer = undefined;
    }
</script>

{#snippet preview()}
    <div class="relative h-full overflow-hidden">
        <div class="absolute inset-0" class:invisible={!content} aria-hidden={!content}>
            <ProductRoomPreview
                {content}
                controls={false}
                label={i18n.t('catalog.spaces.preview', 'Room decoration preview')}
            />
        </div>
        {#if !content}<CatalogPageInfo />{/if}
    </div>
{/snippet}
{#snippet groups()}
    <GroupTabs
        {tabs}
        selected={spaces.group}
        onselect={selectGroup}
        label={i18n.t('catalog.spaces.categories', 'Room surfaces')}
        disabled={catalog.isBusy}
    >
        {#snippet tabLabel(label)}
            <CatalogText
                text={label}
                textStyle="il_button"
                center
                truncate
                color="#333333"
            />
        {/snippet}
    </GroupTabs>
{/snippet}
{#snippet grid()}
    <Border variant={6} blend={0.5} class="h-full overflow-hidden">
        <div class="h-full" aria-busy={catalog.isBusy}>
            {#if offers.length}<CatalogOfferGrid {offers} />
            {:else}<p class="p-2 text-[11px]">
                    {i18n.t('catalog.search.noresults', 'Nothing matches that search.')}
                </p>{/if}
        </div>
    </Border>
{/snippet}
{#snippet purchase()}<CatalogPurchase compact />{/snippet}
<Layout
    definition={catalogSpacesLayout}
    regions={{ preview, tabs: groups, offers: grid, purchase }}
/>
