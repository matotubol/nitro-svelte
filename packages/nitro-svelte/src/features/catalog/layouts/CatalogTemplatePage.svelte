<script lang="ts">
    import { externalLink, followLink } from '#base/features/navigation/api';
    import { openGroupCreation } from '#base/features/groups/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Button from '#base/ui/controls/Button.svelte';
    import type { CatalogLayoutProps } from './catalogPageRenderer';
    import { catalog } from '../catalog.state.svelte';
    import CatalogText from '../components/CatalogText.svelte';
    import { resolveCatalogLayout } from './catalogPageLayouts';
    import { catalogTemplates } from './catalogTemplates.generated';
    import type { CatalogTemplate, CatalogPart } from './catalogTemplate';
    import CatalogTemplateWidget from './CatalogTemplateWidget.svelte';
    import { catalogServiceText } from './catalogServiceText';
    import { pageImage, pageText } from './pageLocalization';
    import { offerFamilies } from './offerVariants';
    import { getOwnedBadges } from '#base/features/inventory/api';

    const { page }: CatalogLayoutProps = $props();
    let badge = $state('');
    let color = $state('');
    const layout = $derived(resolveCatalogLayout(page.layoutCode));
    const fixedPage = $derived(
        layout?.template === 'badge_display' || layout?.template === 'guild_frontpage',
    );
    const badgeCodes = $derived.by(() => {
        if (layout?.template !== 'badge_display') return [];
        const excluded = new Set(
            (config.getString('badge.display.excluded.badgeCodes') ?? '')
                .split(',')
                .map(code => code.trim()),
        );
        return getOwnedBadges()
            .map(entry => entry.code)
            .filter(code => !excluded.has(code));
    });
    // Reconcile a draft with authoritative inventory removals and changed hotel exclusions.
    $effect(() => {
        if (badge && !badgeCodes.includes(badge)) badge = '';
    });
    function isXmlPage(name: string): name is keyof typeof catalogTemplates {
        return Object.hasOwn(catalogTemplates, name);
    }
    const design = $derived.by((): CatalogTemplate | undefined => {
        const name = layout?.template;
        if (!name) return undefined;
        return isXmlPage(name) ? catalogTemplates[name] : undefined;
    });
    const service = $derived(layout && catalogServiceText(layout.template));
    const families = $derived(
        layout?.template === 'trophies'
            ? offerFamilies(catalog.visibleOffers, 'trophies')
            : [],
    );
    function imageUrl(part: Extract<CatalogPart, { kind: 'image' }>) {
        const image = pageImage(page, part.name);
        if (image)
            return config.getString('asset.urls.catalog')?.replace('%name%', image);
        if (
            part.asset === '${image.library.url}catalogue/diamond_info_illustration.gif'
        )
            return '/assets/flash/catalog/diamond_info_illustration.gif';
        if (part.asset?.startsWith('${image.library.url}'))
            return (
                config.getString('image.library.url') &&
                part.asset.replace(
                    '${image.library.url}',
                    config.getString('image.library.url') ?? '',
                )
            );
        return undefined;
    }
</script>

{#if design}
    <div
        class="catalog-template h-full text-xs text-[#333]"
        class:overflow-clip={fixedPage}
        class:overflow-auto={!fixedPage}
        aria-busy={catalog.isBusy}
    >
        {#if service}<p
                role="status"
                class="border-b border-black/15 bg-white/60 px-2 py-1.5"
            >
                <CatalogText
                    text={i18n.t('catalog.service.' + layout?.template, service)}
                    wrap={15}
                />
            </p>{/if}
        <div
            class="relative"
            style:width="{design.width}px"
            style:height="{design.height}px"
        >
            {#each design.parts as part, index (index)}
                {#if part.kind === 'panel'}
                    <div
                        class="pointer-events-none absolute rounded border border-black/20"
                        style={regionStyle(design, part)}
                        style:background-color={part.color}
                    ></div>
                {:else if part.kind === 'text'}
                    {@const value =
                        pageText(page, part.name) ||
                        (part.caption ? i18n.t(part.caption, '') : '')}
                    {#if value}
                        <div
                            class="absolute"
                            class:overflow-auto={!part.textField}
                            class:overflow-clip={part.textField &&
                                !part.textField.autoSize}
                            style={regionStyle(design, part)}
                            style:width={part.textField?.autoSize &&
                            !part.textField.wordWrap
                                ? 'max-content'
                                : undefined}
                            style:height={part.textField?.autoSize ? 'auto' : undefined}
                        >
                            <CatalogText
                                rich
                                wrap={part.textField
                                    ? part.textField.wordWrap
                                        ? 'font'
                                        : undefined
                                    : 15}
                                format={part.textField?.format}
                                text={value}
                                textStyle={part.style}
                                size={part.size}
                                center={part.center}
                                color={part.color}
                            />
                        </div>
                    {/if}
                {:else if part.kind === 'image'}
                    {@const src = imageUrl(part)}
                    {#if src}
                        {@const link =
                            part.link &&
                            externalLink(i18n.t('link.format.' + page.layoutCode, ''))}
                        <div
                            class="absolute grid place-items-center overflow-hidden"
                            style={regionStyle(design, part)}
                        >
                            {#if link}
                                <button
                                    type="button"
                                    class="size-full"
                                    aria-label={catalog.contentNode?.title}
                                    onclick={() => followLink(link)}
                                    ><img
                                        class="pixel-art mx-auto"
                                        {src}
                                        alt=""
                                    /></button
                                >
                            {:else}<img
                                    class="pixel-art max-h-full max-w-full object-contain"
                                    {src}
                                    alt=""
                                />{/if}
                        </div>
                    {/if}
                {:else if part.kind === 'field'}
                    <div style={regionStyle(design, part)}>
                        {#if part.control === 'select'}
                            <select
                                disabled
                                class="size-full rounded border"
                                aria-label={i18n.t(part.label)}
                            ></select>
                        {:else if part.control === 'textarea'}
                            <textarea
                                class="size-full resize-none rounded border"
                                aria-label={i18n.t(part.label)}
                                maxlength={part.limit}
                            ></textarea>
                        {:else}
                            <input
                                class="size-full rounded border bg-white"
                                aria-label={i18n.t(part.label)}
                                maxlength={part.limit}
                            />
                        {/if}
                    </div>
                {:else if part.kind === 'control'}
                    <Button
                        variant={3}
                        class="absolute text-xs"
                        style={regionStyle(design, part)}
                        disabled={part.name !== 'start_guild_purchase'}
                        onclick={part.name === 'start_guild_purchase'
                            ? openGroupCreation
                            : undefined}
                        ><CatalogText
                            text={i18n.t(
                                part.caption,
                                part.name === 'start_guild_purchase'
                                    ? 'Create a group'
                                    : '',
                            )}
                            textStyle={part.textStyle}
                            center
                            truncate
                        /></Button
                    >
                {:else}
                    <div
                        class="absolute"
                        style={regionStyle(design, part)}
                        class:pointer-events-none={part.name === 'specialInfoWidget'}
                        data-widget={part.name}
                    >
                        <CatalogTemplateWidget
                            name={part.name}
                            {page}
                            {families}
                            {badgeCodes}
                            bind:badge
                            bind:color
                        />
                    </div>
                {/if}
            {/each}
        </div>
    </div>
{/if}

<style>
    .catalog-template {
        font-family: Ubuntu, sans-serif;
    }
</style>
