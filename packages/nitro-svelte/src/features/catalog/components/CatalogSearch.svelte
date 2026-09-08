<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import SearchInput from '#base/ui/controls/SearchInput.svelte';
    import { catalog } from '../catalog.state.svelte';

    let scope = $state<'page' | 'catalog'>(catalog.catalogSearch ? 'catalog' : 'page');
    const applied = $derived(
        scope === 'page'
            ? catalog.pageFilter.text
            : (catalog.catalogSearch?.text ?? ''),
    );
    let text = $derived(applied);

    const submit = () => catalog.search({ scope, text });
</script>

<div class="flex h-full min-w-0 items-center gap-1">
    <select
        aria-label={i18n.t('catalog.search.scope', 'Search in')}
        class="h-6 w-[65px] shrink-0 rounded border border-[#aaa] bg-white px-0.5 text-[10px] text-[#666]"
        value={scope}
        onchange={event => {
            scope = event.currentTarget.value === 'catalog' ? 'catalog' : 'page';
            catalog.search({ scope, text: '' });
        }}
    >
        <option value="page">{i18n.t('catalog.search.page_scope', 'Items')}</option>
        <option value="catalog">{i18n.t('catalog.search.index_scope', 'Pages')}</option>
    </select>
    <div class="min-w-0 flex-1">
        <SearchInput
            variant={105}
            bind:value={text}
            placeholder={scope === 'page'
                ? i18n.t('catalog.search.current_page', 'Filter this page')
                : i18n.t('catalog.search.pages', 'Search pages')}
            onsubmit={submit}
            onclear={submit}
        />
    </div>
</div>
