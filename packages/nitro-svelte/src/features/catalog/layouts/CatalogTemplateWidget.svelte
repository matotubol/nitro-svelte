<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import type { CatalogPage } from '../catalogOffer';
    import CatalogOfferGrid from '../components/CatalogOfferGrid.svelte';
    import CatalogBuilderSubscription from '../components/CatalogBuilderSubscription.svelte';
    import CatalogSpecialInfo from '../components/CatalogSpecialInfo.svelte';
    import { GroupBadge } from '#base/features/groups';
    import CatalogProductPreview from '../components/CatalogProductPreview.svelte';
    import CatalogPurchase from '../components/CatalogPurchase.svelte';
    import CatalogOfferPrice from '../components/CatalogOfferPrice.svelte';
    import CatalogFeaturedItems from '../components/CatalogFeaturedItems.svelte';
    import CatalogBadgePicker from '../components/CatalogBadgePicker.svelte';
    import CatalogTrophyPicker from '../components/CatalogTrophyPicker.svelte';
    import CatalogColorSwatch from '../components/CatalogColorSwatch.svelte';
    import CatalogVariantPicker from '../components/CatalogVariantPicker.svelte';
    import CatalogPetOffers from '../components/CatalogPetOffers.svelte';
    import CatalogProductIcon from '../components/CatalogProductIcon.svelte';
    import CatalogText from '../components/CatalogText.svelte';
    import type { PageWidget } from './catalogTemplate';
    import type { OfferFamily } from './offerVariants';

    import CatalogPetPreview from '../components/CatalogPetPreview.svelte';
    import CatalogSongPreview from '../components/CatalogSongPreview.svelte';
    import {
        badgePreviewData,
        guildPreviewData,
        colorPreviewData,
        furniturePalette,
    } from './previewCustomization';

    let {
        name,
        page,
        families,
        badgeCodes,
        badge = $bindable(''),
        color = $bindable(''),
    }: {
        name: PageWidget;
        page: CatalogPage;
        families: readonly OfferFamily[];
        badgeCodes: readonly string[];
        badge?: string;
        color?: string;
    } = $props();
    const colors = $derived(
        page.layoutCode === 'recolorable_furniture'
            ? furniturePalette(catalog.activeOffer?.product.furnitureData?.className)
            : [],
    );
    const picked = $derived(colors.includes(color) ? color : colors[0]);
    const preview = $derived(
        page.layoutCode === 'badge_display'
            ? badgePreviewData(badge)
            : catalog.guildLayout && catalog.selectedGuild
              ? guildPreviewData(catalog.selectedGuild)
              : picked
                ? colorPreviewData(picked)
                : undefined,
    );
    const family = $derived(
        families.find(group =>
            group.variants.some(v => v.offer === catalog.activeOffer),
        ),
    );
</script>

{#if name === 'productViewWidget'}
    <CatalogProductPreview objectData={preview} />
{:else if name === 'guildSelectorWidget'}
    {#if catalog.guildChoices.length}
        <select
            class="w-full rounded border bg-white p-1"
            aria-label={i18n.t('group.name', 'Group')}
            value={catalog.selectedGuild?.groupId}
            onchange={event => catalog.selectGuild(Number(event.currentTarget.value))}
        >
            {#each catalog.guildChoices as group (group.groupId)}
                <option value={group.groupId}>{group.groupName}</option>
            {/each}
        </select>
    {:else}
        <p>
            {i18n.t(
                'catalog.guild_selector.members_only',
                'Create or join a group to buy group furniture.',
            )}
        </p>
    {/if}
{:else if name === 'guildBadgeViewWidget' && catalog.selectedGuild}
    <GroupBadge code={catalog.selectedGuild.badgeCode} />
{:else if name === 'builderSubscriptionWidget'}
    <CatalogBuilderSubscription />
{:else if name === 'specialInfoWidget' && !catalog.activeOffer}
    <CatalogSpecialInfo {page} />
{:else if name === 'petPreviewWidget'}
    <CatalogPetPreview />
{:else if name === 'songDiskProductViewWidget'}
    <CatalogSongPreview />
{:else if name === 'itemGridWidget'}
    <div class="h-full overflow-hidden rounded border border-black/25">
        {#if catalog.visibleOffers.length}<CatalogOfferGrid />{:else}<p class="p-2">
                {i18n.t('catalog.page.empty', 'This page has nothing for sale.')}
            </p>{/if}
    </div>
{:else if name === 'purchaseWidget'}
    {#if page.layoutCode === 'badge_display'}
        <div
            class="grid h-full min-w-0 grid-cols-[minmax(0,1fr)_150px] items-center gap-1"
        >
            <div class="min-w-0">
                <CatalogText
                    text={i18n.t(
                        'catalog.badge_display.engraving_unavailable',
                        'Badge engraving is unavailable on this hotel.',
                    )}
                    textStyle="u_small"
                    wrap={12}
                />
            </div>
            <CatalogPurchase compact />
        </div>
    {:else}
        <CatalogPurchase compact />
    {/if}
{:else if name === 'featuredItemsWidget'}
    <CatalogFeaturedItems items={page.frontPageItems} />
{:else if name === 'redeemItemCodeWidget'}
    <label class="flex h-full items-center gap-1"
        >{i18n.t('catalog.redeem', 'Voucher')}
        <input
            class="min-w-0 flex-1 rounded border"
            disabled
            placeholder={i18n.t(
                'catalog.voucher.unavailable',
                'Redemption unavailable',
            )}
        /></label
    >
{:else if name === 'trophyWidget'}
    <CatalogTrophyPicker {families} />
{:else if name === 'colourGridWidget' && family && family.variants.length > 1}
    <CatalogVariantPicker {family} large />
{:else if name === 'textInputWidget'}
    <textarea
        class="size-full resize-none rounded border bg-white px-1"
        maxlength="300"
        aria-label={i18n.t('catalog.trophy.inscription', 'Trophy inscription')}
    ></textarea>
{:else if name === 'userBadgeSelectorWidget'}
    <CatalogBadgePicker {badgeCodes} bind:selection={badge} />
{:else if name === 'petsWidget'}
    <CatalogPetOffers {page} />
{:else if name === 'simplePriceWidget' && catalog.activeOffer}
    <CatalogOfferPrice offer={catalog.activeOffer} />
{:else if name === 'bundleGridScrollWidget'}
    <ul class="h-full overflow-auto rounded border">
        {#each catalog.activeOffer?.products ?? [] as product, index (index)}
            <li class="flex items-center gap-1">
                <span
                    class="grid size-10 shrink-0 place-items-center"
                    data-offer-icon={product === catalog.activeOffer?.product
                        ? catalog.activeOffer.offerId
                        : undefined}><CatalogProductIcon {product} /></span
                >{product.productCount} × {product.name}
            </li>
        {/each}
    </ul>
{:else if name === 'recolorableFurnitureWidget'}
    <div class="flex flex-wrap gap-1">
        {#each colors as swatch (swatch)}
            <CatalogColorSwatch
                color={'#' + swatch}
                label={'#' + swatch}
                selected={picked === swatch}
                onclick={() => (color = swatch)}
            />
        {/each}
    </div>
{/if}
