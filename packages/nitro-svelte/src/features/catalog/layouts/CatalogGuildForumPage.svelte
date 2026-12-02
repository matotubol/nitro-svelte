<script lang="ts">
    import { GroupBadge } from '#base/features/groups';
    import { openGroupSearch } from '#base/features/navigator/api';
    import { followLink } from '#base/features/navigation/api';
    import { user } from '#base/features/user/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Button from '#base/ui/controls/Button.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { catalog } from '../catalog.state.svelte';
    import type { CatalogLayoutProps } from './catalogPageRenderer';
    import { catalogForumLayout as layout } from './catalogForumLayout.generated';
    import { catalogTextRuns } from './catalogTextRuns';
    import { pageText } from './pageLocalization';
    import { canPurchaseCatalogOffer } from './purchasePolicy';
    import CatalogOfferPrice from '../components/CatalogOfferPrice.svelte';

    const { page }: CatalogLayoutProps = $props();
    const sheet = layout.page;
    const { option, selector, purchase, priceBox } = layout;
    const teaser = sheet.teaser.variables.asset_uri.replace(
        '${image.library.url}catalogue/',
        '/assets/flash/catalog/',
    );
    const selected = $derived(catalog.selectedGuild);
    const offer = $derived(catalog.activeOffer);
    const options = $derived(
        catalog.guildChoices.map(g => ({ value: g.groupId, label: g.groupName })),
    );
    const disabled = $derived(
        !offer ||
            !selected ||
            !canPurchaseCatalogOffer(page.layoutCode, offer) ||
            catalog.isBusy ||
            catalog.isPurchasePending ||
            user.info.accountSafetyLocked,
    );
    // The imported English article has a duplicate '<' immediately before its opening italic tag.
    const article = $derived(
        catalogTextRuns(
            (pageText(page, 'ctlg_description') ?? '').replace(/^<(?=<i>)/i, ''),
        ),
    );
</script>

<section class="forum-sheet" aria-label={i18n.t('group.forum', 'Group forum')}>
    <div class="article" style={regionStyle(sheet, sheet.article)}>
        {#each article as run, index (index)}<span
                class:bold={run.bold}
                class:italic={run.italic}
                class:underline={run.underline}
                style:font-size={run.size ? run.size + 'px' : undefined}
                style:line-height={run.size ? run.size + 2 + 'px' : undefined}
                style:color={run.color}
                >{#if run.link}{@const link = run.link}<button
                        type="button"
                        class="article-link"
                        onclick={() => followLink(link)}>{run.text}</button
                    >{:else}{run.text}{/if}</span
            >{/each}
    </div>
    <img
        src={teaser}
        alt=""
        class="pixel-art"
        style={regionStyle(sheet, sheet.teaser)}
    />

    {#if offer}
        <div class="price-anchor" style={regionStyle(sheet, sheet.price)}>
            <div
                class="price-box"
                style:right={sheet.price.width - priceBox.x - priceBox.width + 'px'}
                style:top={priceBox.y + 'px'}
            >
                <Border
                    variant={priceBox.style}
                    tint={offer.priceInActivityPoints || offer.priceInSilver
                        ? undefined
                        : '#e4c47d'}
                    class="inline-flex items-center justify-center px-[3px]"
                >
                    <span
                        class="inline-flex items-center"
                        style:min-height={priceBox.height + 'px'}
                        ><CatalogOfferPrice {offer} preview /></span
                    >
                </Border>
            </div>
        </div>
    {/if}

    <div style={regionStyle(sheet, sheet.selector)}>
        {#if selected}
            <div style={regionStyle(selector, selector.list)}>
                <Select
                    value={selected.groupId}
                    {options}
                    variant={0}
                    label={i18n.t('group.name', 'Group')}
                    itemHeight={option.height}
                    onchange={(id: number) => catalog.selectGuild(id)}
                >
                    {#snippet labelContent(label: string, id: number)}
                        {@const guild = catalog.guildChoices.find(
                            g => g.groupId === id,
                        )}
                        <span
                            class="guild-option"
                            style:width={option.width + 'px'}
                            style:height={option.height + 'px'}
                        >
                            <span
                                class="guild-option-name"
                                style={regionStyle(option, {
                                    ...option.name,
                                    width: option.colors.x - option.name.x - 3,
                                })}
                            >
                                {label}
                            </span>
                            {#if guild}
                                <span
                                    class="swatch"
                                    aria-hidden="true"
                                    style={regionStyle(option, option.colors)}
                                    style:--primary={'#' + guild.primaryColor}
                                    style:--secondary={'#' + guild.secondaryColor}
                                ></span>
                            {/if}
                        </span>
                    {/snippet}
                </Select>
            </div>
        {:else}
            <div style={regionStyle(selector, selector.empty)}>
                <Border
                    variant={selector.empty.style}
                    tint={selector.empty.color}
                    class="size-full"
                >
                    <div style={regionStyle(selector.empty, selector.message)}>
                        <FlashLabel
                            {...layoutLabelProps(selector.message)}
                            text={i18n.t(
                                selector.message.caption,
                                'Create or join a group to buy group furniture.',
                            )}
                            onloadfont={loadFlashFont}
                        />
                    </div>
                    <Button
                        variant={selector.find.style}
                        style={regionStyle(selector.empty, selector.find)}
                        onclick={openGroupSearch}
                    >
                        <FlashLabel
                            text={i18n.t(selector.find.caption, 'Find groups to join!')}
                            textStyle="button_shiny_regular"
                            center
                            onloadfont={loadFlashFont}
                        />
                    </Button>
                </Border>
            </div>
        {/if}
    </div>

    {#if selected}
        <div class="grid place-items-center" style={regionStyle(sheet, sheet.badge)}>
            <GroupBadge code={selected.badgeCode} />
        </div>
    {/if}
    {#if selected?.hasForum}
        <div
            style={regionStyle(sheet, { ...sheet.warning, horizontal: 'stretch' })}
            role="status"
        >
            <div
                style={regionStyle(sheet.warning, {
                    ...sheet.warningText,
                    horizontal: 'stretch',
                })}
            >
                <FlashLabel
                    text={i18n.t(
                        sheet.warningText.caption,
                        'This group already has a forum, so you’ll get just a new forum terminal for it!',
                    )}
                    {...layoutLabelProps(sheet.warningText)}
                    topAligned
                    onloadfont={loadFlashFont}
                />
            </div>
        </div>
    {/if}

    <div style={regionStyle(sheet, { ...sheet.purchase, horizontal: 'stretch' })}>
        {#if offer}
            <div
                style={regionStyle(purchase, {
                    ...purchase.buttons,
                    horizontal: 'stretch',
                })}
            >
                <Button
                    family="containerButton"
                    variant={purchase.buy.style}
                    tint={purchase.buy.color}
                    style={regionStyle(purchase.buttons, {
                        ...purchase.buy,
                        horizontal: 'end',
                    })}
                    {disabled}
                    onclick={() => catalog.openPurchase()}
                >
                    <FlashLabel
                        text={i18n.t(purchase.label.caption, 'Buy')}
                        {...layoutLabelProps(purchase.label)}
                        center
                        onloadfont={loadFlashFont}
                    />
                </Button>
            </div>
        {:else}
            <Border
                variant={purchase.info.style}
                blend={purchase.info.blend}
                class="size-full"
            >
                <div
                    style={regionStyle(purchase.info, {
                        ...purchase.infoText,
                        horizontal: 'stretch',
                    })}
                >
                    <FlashLabel
                        {...layoutLabelProps(purchase.infoText)}
                        text={i18n.t(
                            purchase.infoText.caption,
                            'Select an item to buy.',
                        )}
                        center
                        onloadfont={loadFlashFont}
                    />
                </div>
            </Border>
        {/if}
    </div>
</section>

<style>
    .forum-sheet {
        position: relative;
        width: 100%;
        height: 100%;
    }
    .article {
        box-sizing: border-box;
        padding: 2px 8px 2px 2px;
        overflow: clip;
        overflow-clip-margin: 2px;
        overflow-wrap: break-word;
        white-space: pre-line;
        color: #000;
        font:
            12px/13.5px Ubuntu,
            sans-serif;
    }
    .bold {
        font-weight: 700;
    }
    .italic {
        font-style: italic;
    }
    .article-link,
    .underline {
        text-decoration: underline;
    }
    .price-box {
        position: absolute;
        width: max-content;
    }
    .guild-option {
        position: relative;
        display: block;
    }
    .guild-option-name {
        font:
            12px/17px Ubuntu,
            sans-serif;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .swatch {
        border: 1px solid black;
        background: linear-gradient(
            to right,
            var(--primary) 10px,
            var(--secondary) 10px
        );
    }
</style>
