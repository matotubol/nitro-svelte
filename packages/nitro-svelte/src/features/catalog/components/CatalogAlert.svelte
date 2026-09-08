<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    import { catalog } from '../catalog.state.svelte';
    import type { CatalogAlert } from '../catalogAlert';
    import { catalogAlertMessage, catalogAlertTitle } from '../catalogAlert';

    /*
     * Why the purchase did not happen. The state holds the reason as a record; the copy
     * is resolved here, so the same refusal reads the same wherever it is raised.
     */
    type Props = {
        alert: CatalogAlert;
    };

    const { alert }: Props = $props();
</script>

<ModalDialog
    title={catalogAlertTitle(alert)}
    width={280}
    onclose={() => catalog.dismissAlert()}
>
    <p class="message">{catalogAlertMessage(alert)}</p>

    {#snippet actions()}
        <button
            type="button"
            class="nitro-button"
            onclick={() => catalog.dismissAlert()}
        >
            {i18n.t('generic.ok', 'OK')}
        </button>
    {/snippet}
</ModalDialog>

<style>
    .message {
        margin: 0;
    }
</style>
