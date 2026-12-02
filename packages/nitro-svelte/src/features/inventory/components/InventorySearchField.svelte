<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    let {
        value = $bindable(),
        onchange,
    }: { value: string; onchange: (text: string) => void } = $props();
</script>

<Border variant={0} class="absolute top-[3px] left-[4px] h-[20px] w-[139px]">
    <input
        class="absolute top-[2px] left-[3px] h-[15px] w-[122px] border-0 bg-transparent p-0 text-[12px] leading-[15px] text-black focus:outline-none"
        aria-label={i18n.t('generic.search', 'Search')}
        bind:value
        onkeydown={event => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                value = '';
                onchange('');
            } else if (event.key === 'Enter' && !event.isComposing) onchange(value);
        }}
    />
    {#if value}
        <button
            type="button"
            class="absolute top-0 left-[120px] grid size-[20px] place-items-center bg-transparent"
            aria-label={i18n.t('generic.clear', 'Clear search')}
            onclick={() => {
                value = '';
                onchange('');
            }}
        >
            <img
                src="/assets/images/layouts/inventory_clear_filter.png"
                alt=""
                class="pixel-art"
            />
        </button>
    {/if}
</Border>
