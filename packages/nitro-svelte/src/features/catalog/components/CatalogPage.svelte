<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import { catalogLayoutLoader } from '../catalogLayouts';

    const page = $derived(catalog.activePage);
    const loader = $derived(page ? catalogLayoutLoader(page.layoutCode) : undefined);
    const layout = $derived(loader?.());
</script>

{#if page}
    {#if layout}
        {#await layout}
            <p role="status" class="p-3 text-xs text-[#666]">
                {i18n.t('generic.loading', 'Loading...')}
            </p>
        {:then module}
            <module.default {page} />
        {:catch}
            <p role="alert" class="p-3 text-xs text-[#666]">
                {i18n.t(
                    'catalog.page.load_failed',
                    'This shop page could not be loaded. Please reopen the page to try again.',
                )}
            </p>
        {/await}
    {:else}
        <p role="status" class="p-3 text-xs text-[#666]">
            {i18n.t(
                'catalog.page.unsupported',
                'This shop page is not available in this client yet.',
            )}
        </p>
    {/if}
{:else if catalog.isBusy}
    <p role="status" class="p-3 text-xs text-[#666]">
        {i18n.t('generic.loading', 'Loading...')}
    </p>
{:else if catalog.tree}
    <p class="p-3 text-xs text-[#666]">
        {i18n.t('catalog.page.choose', 'Choose a page from the shop categories.')}
    </p>
{/if}
