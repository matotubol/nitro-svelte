<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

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

<div class="navigation">
    {#if nodes.length}
        {#each nodes as node (node.key)}
            <CatalogNavigationItem {node} />
        {/each}
    {:else if !catalog.tree}
        <span class="placeholder">{i18n.t('generic.loading', 'Loading...')}</span>
    {/if}
</div>

<style>
    .navigation {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-direction: column;
        padding: 3px 2px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
        overflow-x: hidden;
        overflow-y: auto;
    }

    .placeholder {
        padding: 4px;
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
    }
</style>
