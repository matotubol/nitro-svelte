<script lang="ts">
    import { RespectStatus } from '@nitrodevco/nitro-api';
    import { user } from './user.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    const respect = user.respect;
    const title = $derived(i18n.t('respect.replenish.title', 'Get more respect'));
    const errors: Partial<Record<RespectStatus, string>> = {
        [RespectStatus.Exhausted]: 'You have used today’s respects.',
        [RespectStatus.RefillUnavailable]: 'Today’s refill is unavailable.',
        [RespectStatus.InsufficientDuckets]:
            'You need %amount% duckets to buy this refill.',
        [RespectStatus.DayChanged]:
            'A new day has started. Your daily respects have been refreshed.',
        [RespectStatus.NotInRoom]: 'This player is no longer in your room.',
        [RespectStatus.Restricted]: 'You cannot give respect to this player.',
    };
    const errorMessage = $derived.by(() => {
        const status = respect.issue;
        if (typeof status !== 'number') return '';
        return i18n.t(
            'respect.result.' + status,
            errors[status] ?? 'The hotel could not complete this respect action.',
            { amount: String(respect.price) },
        );
    });
</script>

{#if respect.confirmation || respect.issue === 'timeout'}
    <ModalDialog
        title={respect.confirmation
            ? title
            : i18n.t('respect.pending.title', 'Respect pending')}
        onclose={() => respect.dismiss()}
        variant={3}
        width={310}
    >
        <div class="px-3 py-2">
            <FlashLabel
                text={respect.confirmation
                    ? i18n.t(
                          'respect.replenish.desc',
                          'Buy three more respects for %amount% duckets? You can buy one refill per day.',
                          { amount: String(respect.price) },
                      )
                    : i18n.t(
                          'respect.pending.desc',
                          'The hotel has not confirmed this action. Retry to check the same request.',
                      )}
                textStyle="u_regular"
                onloadfont={loadFlashFont}
                wrap={15}
            />
        </div>
        {#snippet actions()}
            <Button onclick={() => respect.dismiss()}
                ><FlashLabel
                    text={i18n.t('generic.cancel', 'Cancel')}
                    textStyle="u_bold"
                    center
                    onloadfont={loadFlashFont}
                /></Button
            >
            <Button
                onclick={() =>
                    respect.confirmation ? respect.confirmRefill() : respect.retry()}
            >
                <FlashLabel
                    text={respect.confirmation
                        ? i18n.t('generic.buy', 'Buy')
                        : i18n.t('generic.retry', 'Retry')}
                    textStyle="u_bold"
                    center
                    onloadfont={loadFlashFont}
                />
            </Button>
        {/snippet}
    </ModalDialog>
{:else if respect.issue !== undefined}
    <AlertDialog
        title={i18n.t('respect.title', 'Respect')}
        message={errorMessage}
        onclose={() => respect.dismiss()}
    />
{/if}
