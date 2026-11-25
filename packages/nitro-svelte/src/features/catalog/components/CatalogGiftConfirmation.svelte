<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { clubGifts } from '../clubGifts.state.svelte';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    const selected = $derived(clubGifts.selection?.choice.offer);
    const close = () => clubGifts.dismissSelection();
</script>

{#if selected}
    <ModalDialog
        title={i18n.t('catalog.hc.gifts.title', 'HC Gift')}
        variant={3}
        width={280}
        onclose={close}
    >
        <div class="flex items-center gap-3 p-2">
            <span class="grid size-12 place-items-center"
                ><CatalogProductIcon product={selected.product} /></span
            >
            <p>
                {i18n.t(
                    'catalog.hc.gifts.confirm_choice',
                    'Use one gift choice to claim %name%?',
                    { name: selected.name },
                )}
            </p>
        </div>
        {#snippet actions()}
            <Button variant={0} onclick={close}>{i18n.t('cancel', 'Cancel')}</Button>
            <Button variant={0} onclick={() => clubGifts.confirm()}
                >{i18n.t('catalog.club_gift.select', 'Select gift')}</Button
            >
        {/snippet}
    </ModalDialog>
{/if}
