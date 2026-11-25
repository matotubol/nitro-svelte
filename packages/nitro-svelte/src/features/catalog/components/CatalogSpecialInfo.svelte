<script lang="ts">
    import { config } from '#base/runtime/config/config.state.svelte';
    import type { CatalogPage } from '../catalogOffer';
    import { pageImage, pageText } from '../layouts/pageLocalization';
    import CatalogText from './CatalogText.svelte';
    const { page }: { page: CatalogPage } = $props();
    const art = $derived(pageImage(page, 'ctlg_special_img'));
    const url = $derived(
        art && config.getString('asset.urls.catalog')?.replace('%name%', art),
    );
    const text = $derived(pageText(page, 'ctlg_special_txt'));
</script>

{#if url || text}
    <div class="pointer-events-none relative h-full overflow-hidden">
        {#if url}<img
                class="pixel-art absolute bottom-0 left-1/2 max-w-none -translate-x-1/2"
                src={url}
                alt=""
            />{/if}
        {#if text}<div class="absolute inset-x-0.5 top-7">
                <CatalogText rich {text} textStyle="u_bold" center wrap={15} />
            </div>{/if}
    </div>
{/if}
