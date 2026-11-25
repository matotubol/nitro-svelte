<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { CATALOG_MAX_PURCHASE_QUANTITY, catalog } from '../catalog.state.svelte';

    /*
     * `catalog.bundlewidget.spinner` — how many of a bundle to buy. The box is a control:
     * it holds whatever has been typed (including nothing, mid-edit) and only hands a
     * clamped number to the state on commit, so a half-typed "1" never becomes a price.
     */
    // writable derived: typing overrides it, and selecting another offer — which resets
    // the quantity — pulls the box back to whatever the state now holds
    let text = $derived(String(catalog.quantity));

    const commit = () => {
        const parsed = Number.parseInt(text, 10);

        catalog.setQuantity(Number.isFinite(parsed) ? parsed : 1);

        // a clamped entry ("999" -> 100) leaves the quantity unmoved, so the box that
        // still shows the rejected number has to be put back by hand
        text = String(catalog.quantity);
    };

    /* Enter commits by leaving the field, so there is one commit path, not two. */
    const keydown = (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
        if (event.key !== 'Enter') return;

        event.currentTarget.blur();
    };
</script>

<label class="flex shrink-0 items-center gap-1">
    <span class="text-[11px] text-[#333]"
        ><CatalogText
            text={i18n.t('catalog.bundlewidget.quantity', 'Quantity')}
            textStyle="u_bold"
            size={10}
        /></span
    >
    <input
        class="h-5 w-11 rounded border border-[#919191] bg-white px-1 text-center text-[11px] text-black focus-visible:outline-2 focus-visible:outline-[#63c5e9]"
        type="text"
        inputmode="numeric"
        maxlength={String(CATALOG_MAX_PURCHASE_QUANTITY).length}
        aria-label={i18n.t(
            'catalog.bundlewidget.spinner.select.amount',
            'Select amount',
        )}
        bind:value={text}
        onblur={commit}
        onkeydown={keydown}
    />
</label>
