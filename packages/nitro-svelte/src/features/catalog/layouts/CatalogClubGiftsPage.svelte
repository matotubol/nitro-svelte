<script lang="ts">
    import { untrack } from 'svelte';
    import { user } from '#base/features/user/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { clubGifts } from '../clubGifts.state.svelte';
    import CatalogProductIcon from '../components/CatalogProductIcon.svelte';
    import CatalogText from '../components/CatalogText.svelte';
    import type { CatalogLayoutProps } from './catalogPageRenderer';
    import { catalogClubLayout } from './catalogClubLayout.generated';

    const { page }: CatalogLayoutProps = $props();
    const { gifts: layout, gift: row } = catalogClubLayout;
    const statusId = $derived('club-gift-status-' + page.pageId);
    const shelf = $derived(clubGifts.shelf);
    const intro = $derived.by(() => {
        if (clubGifts.phase === 'failed')
            return i18n.t(
                'catalog.hc.gifts.refresh_failed',
                'Gift status could not be confirmed.',
            );
        if (!shelf || clubGifts.phase === 'claiming')
            return i18n.t('generic.wait', 'Please wait...');
        if (shelf.available)
            return i18n.t(
                'catalog.club_gift.available',
                'Choose an HC gift. Available gifts: %amount%.',
                { amount: String(shelf.available) },
            );
        if (shelf.daysUntilNext === 1)
            return i18n.t(
                'catalog.hc.gifts.one_day_left',
                'Your next choice unlocks after 1 more HC day.',
            );
        if (shelf.daysUntilNext)
            return i18n.t(
                'catalog.club_gift.days_until_next',
                'Your next choice unlocks after %days% more HC days.',
                { days: String(shelf.daysUntilNext) },
            );
        if (
            shelf.nextClaim > 1 &&
            shelf.choices.every(choice => choice.daysRequired <= shelf.daysUsed)
        )
            return i18n.t(
                'catalog.hc.gifts.finished',
                'You have used your choice for all current unlocks.',
            );
        return i18n.t(
            'catalog.hc.gifts.unlock_info',
            'Choose one gift when you reach a new HC-day requirement.',
        );
    });
    const footer = $derived.by(() => {
        if (clubGifts.outcome === 'granted')
            return i18n.t(
                'catalog.hc.gifts.received',
                'Your gift was added to your inventory.',
            );
        if (clubGifts.outcome === 'refused')
            return i18n.t(
                'catalog.hc.gifts.refused',
                'That gift could not be claimed.',
            );
        return shelf
            ? i18n.t('catalog.hc.gifts.used', 'HC days used: %days%', {
                  days: String(shelf.daysUsed),
              })
            : '';
    });
    $effect(() => {
        void user.clubDaysRemaining;
        untrack(() => clubGifts.refresh());
        return () => clubGifts.dismissSelection();
    });
</script>

<section class="relative h-full text-xs text-black">
    <div id={statusId} style={regionStyle(layout, layout.intro)} role="status">
        <CatalogText text={intro} textStyle="u_italic" center wrap={15} />
        {#if clubGifts.phase === 'failed'}<button
                type="button"
                class="mx-auto block underline"
                onclick={() => clubGifts.refresh()}
                >{i18n.t('generic.retry', 'Refresh')}</button
            >{/if}
    </div>
    <ul
        class="space-y-1 overflow-y-auto"
        style={regionStyle(layout, layout.list)}
        aria-describedby={statusId}
        aria-label={i18n.t('catalog.hc.gifts.title', 'HC Gift')}
    >
        {#each shelf?.choices ?? [] as choice (choice.offer.offerId)}
            <li
                class="mx-auto"
                style:width={row.width + 'px'}
                style:height={row.height + 'px'}
            >
                <Border variant={0} tint="#e3e3e3" class="h-full">
                    <div
                        class="grid place-items-center"
                        style={regionStyle(row, row.image)}
                    >
                        <CatalogProductIcon product={choice.offer.product} />
                    </div>
                    {#if choice.vip}
                        <img
                            class="absolute [image-rendering:pixelated]"
                            style:left={row.badge.x + 'px'}
                            style:top={row.badge.y + 'px'}
                            width="19"
                            height="10"
                            src="/assets/flash/catalog/club_gift_vip.png"
                            alt="HC"
                        />
                    {/if}
                    <div
                        style={regionStyle(row, {
                            ...row.name,
                            width: row.width - row.name.x - 5,
                        })}
                    >
                        <CatalogText
                            text={choice.offer.name}
                            textStyle="u_bold"
                            truncate
                        />
                    </div>
                    <div
                        style={regionStyle(row, {
                            ...row.description,
                            width: row.width - row.description.x - 5,
                        })}
                    >
                        <CatalogText
                            text={choice.offer.product.furnitureData?.description ?? ''}
                            textStyle="u_small"
                            truncate
                        />
                    </div>
                    {#if shelf}
                        {@const missingDays = Math.max(
                            0,
                            choice.daysRequired - shelf.daysUsed,
                        )}
                        <div style={regionStyle(row, row.requirement)}>
                            <CatalogText
                                text={missingDays
                                    ? i18n.t(
                                          choice.vip
                                              ? 'catalog.club_gift.vip_missing'
                                              : 'catalog.club_gift.club_missing',
                                          '%days% more days of HC required',
                                          { days: String(missingDays) },
                                      )
                                    : choice.selectable
                                      ? i18n.t(
                                            'catalog.club_gift.selectable',
                                            'You can select this gift',
                                        )
                                      : ''}
                                textStyle="u_small"
                            />
                        </div>
                    {/if}
                    <Button
                        variant={3}
                        style={`position:absolute;right:${row.width - row.select.x - row.select.width}px;top:${row.select.y}px;height:${row.select.height}px;width:max-content`}
                        disabled={clubGifts.phase !== 'ready' || !choice.selectable}
                        onclick={() => clubGifts.choose(choice)}
                    >
                        <CatalogText
                            text={i18n.t('catalog.club_gift.select', 'Select gift')}
                            textStyle="button_shiny_regular"
                            center
                        />
                    </Button>
                </Border>
            </li>
        {:else}
            {#if shelf}<li class="text-center">
                    {i18n.t(
                        'catalog.hc.gifts.empty',
                        'There are no gifts on the shelf.',
                    )}
                </li>{/if}
        {/each}
    </ul>
    <div role="status" style={regionStyle(layout, layout.footer)}>
        <CatalogText text={footer} textStyle="u_small" center />
    </div>
</section>
