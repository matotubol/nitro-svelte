<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import FloatingPanel from '#base/ui/FloatingPanel.svelte';

    import { catalogHandler } from './catalog.handler.svelte';

    catalogHandler();
</script>

<FloatingPanel id="catalog" title={i18n.t('catalog.title', 'Shop')}>
    <div class="flex h-64 w-96 items-center justify-center text-sm text-white/60">
        Catalog — views land here
    </div>
</FloatingPanel>
