<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { catalogShell } from '../layouts/catalogShell';

    import { catalog } from '../catalog.state.svelte';
    import CatalogNavigationItem from './CatalogNavigationItem.svelte';

    /*
     * The page tree under the open tab. The tab itself is the strip above, so what is
     * listed here is its children — an expandable branch per sub-category.
     */
    const nodes = $derived(
        catalog.activeTab?.children.filter(node => node.visible) ?? [],
    );
</script>

<Border variant={6} blend={0.5} class="relative h-full overflow-hidden">
    <ScrollArea
        style={regionStyle(
            catalogShell.regions.navigation,
            catalogShell.navigationList,
        )}
    >
        <div class="flex min-w-0 flex-col">
            {#if catalog.searchResults?.kind === 'unavailable'}
                <span role="status" class="p-1 text-[11px] text-[#666]"
                    >{i18n.t(
                        'catalog.search.filters_unavailable',
                        'Product filters are available on the current page only.',
                    )}</span
                >
            {:else if catalog.searchResults?.kind === 'pages'}
                {#each catalog.searchResults.nodes as node (node.key)}
                    <button
                        type="button"
                        class="p-1 text-left text-[11px] text-[#666] hover:bg-[#82d1ed]"
                        onclick={() => catalog.openPageById(node.pageId)}
                        ><CatalogText
                            text={node.title}
                            color="#666666"
                            truncate
                        /></button
                    >
                {:else}
                    <span role="status" class="p-1 text-[11px] text-[#666]"
                        >{i18n.t('catalog.search.no_pages', 'No matching pages.')}</span
                    >
                {/each}
            {:else if nodes.length}
                {#each nodes as node (node.key)}
                    <CatalogNavigationItem {node} />
                {/each}
            {:else if !catalog.tree}
                <span class="p-1 text-[11px] text-[#666]"
                    >{i18n.t('generic.loading', 'Loading...')}</span
                >
            {/if}
        </div>
    </ScrollArea>
</Border>
