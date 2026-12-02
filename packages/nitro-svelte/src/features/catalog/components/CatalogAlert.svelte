<script lang="ts">
    import { creditsShopLink, followLink } from '#base/features/navigation/api';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';

    import { catalog } from '../catalog.state.svelte';
    import type { CatalogAlert } from '../catalogAlert';
    import {
        catalogAlertMessage,
        catalogAlertTitle,
        isCreditShortfall,
    } from '../catalogAlert';

    /*
     * Why the purchase did not happen. The state holds the reason as a record; the copy
     * is resolved here, so the same refusal reads the same wherever it is raised.
     */
    type Props = {
        alert: CatalogAlert;
    };

    const { alert }: Props = $props();
    function confirmCredits(): void {
        const shop = creditsShopLink();
        catalog.dismissAlert();
        if (shop) followLink(shop);
    }
</script>

<AlertDialog
    appearance={isCreditShortfall(alert) ? 'confirm' : 'standard'}
    title={catalogAlertTitle(alert)}
    message={catalogAlertMessage(alert)}
    onconfirm={isCreditShortfall(alert) ? confirmCredits : undefined}
    onclose={() => catalog.dismissAlert()}
/>
