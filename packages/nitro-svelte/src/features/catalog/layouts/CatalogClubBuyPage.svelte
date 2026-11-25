<script lang="ts">
    import { user } from '#base/features/user/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import type { CatalogPage } from '../catalogOffer';
    import CatalogClubOfferRow from '../components/CatalogClubOfferRow.svelte';
    import CatalogText from '../components/CatalogText.svelte';
    import { catalogClubLayout } from './catalogClubLayout.generated';
    import { isClubOffer } from './clubOffer';

    const { page }: { page: CatalogPage } = $props();
    const layout = catalogClubLayout.page;
    const offers = $derived(page.offers.filter(isClubOffer));
    const member = $derived(user.clubDaysRemaining > 0);
    const centerLink = '<a href="event:habboUI/open/hccenter">HC Center &gt;&gt;</a>';
    // The shipped English external text stops halfway through its opening anchor.
    const footer = $derived(
        i18n
            .t(
                'catalog.vip.buy.hccenter',
                'Find out about HC Payday, gifts, benefits and more in the ' +
                    centerLink,
            )
            .replace(/<a href\s*$/i, centerLink),
    );
</script>

<section
    class="club-page relative h-full overflow-hidden bg-[#ecece5] text-black"
    aria-label={i18n.t('generic.habboclub', 'Habbo Club')}
>
    <div style={regionStyle(layout, layout.teaser)}>
        <img
            class="mx-auto [image-rendering:pixelated]"
            src="/assets/flash/catalog/clubcat_pic.gif"
            width="103"
            height="170"
            alt=""
        />
    </div>
    <div class="grid items-center" style={regionStyle(layout, layout.title)}>
        <CatalogText
            text={member
                ? i18n.t('catalog.vip.extend.title', 'Want More HC?')
                : i18n.t('catalog.vip.buy.title', 'Join HC!')}
            textStyle="u_bold"
            center
            color="#000000"
        />
    </div>
    <div style={regionStyle(layout, layout.info)}>
        <CatalogText
            text={member
                ? i18n.t(
                      'catalog.vip.extend.info',
                      'You have %days% days of HC left. Extend your membership below.',
                      { days: String(user.clubDaysRemaining) },
                  )
                : i18n.t(
                      'catalog.vip.buy.info',
                      'Get exclusive clothes and hair styles and so much more!',
                  )}
            rich
            center
            wrap={16}
            color="#000000"
        />
    </div>
    <ul class="space-y-1 overflow-y-auto" style={regionStyle(layout, layout.list)}>
        {#each offers as offer (offer.offerId)}
            <CatalogClubOfferRow {offer} />
        {:else}
            <li role="status" class="p-2 text-center">
                {i18n.t(
                    'catalog.hc.empty',
                    'There are no HC memberships for sale right now.',
                )}
            </li>
        {/each}
    </ul>
    <footer style={regionStyle(layout, layout.footer)}>
        <CatalogText text={footer} rich center color="#000000" />
    </footer>
</section>
