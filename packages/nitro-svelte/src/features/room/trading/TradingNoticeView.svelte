<script lang="ts">
    import { trading } from './trading.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import Button from '#base/ui/controls/Button.svelte';
</script>

{#if trading.notice}
    <ModalDialog
        title={i18n.t('inventory.trading.title', 'Trading')}
        onclose={() => trading.dismissNotice()}
    >
        <p role="alert">{trading.notice}</p>
        {#snippet actions()}<Button onclick={() => trading.dismissNotice()}
                >{i18n.t('generic.ok', 'OK')}</Button
            >{/snippet}
    </ModalDialog>
{/if}
