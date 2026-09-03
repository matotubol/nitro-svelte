<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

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

<label class="spinner">
    <span class="label">{i18n.t('catalog.bundlewidget.quantity', 'Quantity')}</span>
    <input
        class="nitro-field input"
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

<style>
    .spinner {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 4px;
    }

    .label {
        color: rgb(255 255 255 / 0.6);
        font-size: 11px;
    }

    .input {
        width: 44px;
        text-align: center;
    }
</style>
