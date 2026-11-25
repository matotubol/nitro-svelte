<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    import TradingNameWarningView from './TradingNameWarningView.svelte';
    import { trading } from './trading.state.svelte';

    const notice = $derived(trading.noticeDialog);
    const openFailure = $derived(notice?.kind === 'openFailure');
</script>

{#if trading.nameWarning}
    <TradingNameWarningView />
{:else if notice}
    <AlertDialog
        title={notice.title ??
            (openFailure
                ? i18n.t('inventory.trading.openfail.title', 'Trade unavailable')
                : i18n.t('inventory.trading.notification.title', 'Trading'))}
        subtitle={openFailure
            ? i18n.t('inventory.trading.openfail.caption', 'The trade could not start')
            : undefined}
        message={notice.message}
        appearance={openFailure ? 'simple' : 'standard'}
        onclose={() => trading.dismissNotice()}
    />
{/if}
