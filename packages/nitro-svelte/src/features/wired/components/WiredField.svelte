<script lang="ts">
    import type { Snippet } from 'svelte';

    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredField } from '../vocabulary';

    type Props = {
        field: WiredField;
        /** the control, handed the resolved label so it can name itself for a reader */
        children: Snippet<[string]>;
    };

    const { field, children }: Props = $props();

    /*
     * One field's chrome, once. The label and the help line are the server's English
     * unless this client holds a translation for their keys (D-W23), and the shell is the
     * same `nitro-label` + `nitro-field` pair every other dialog in the client uses — six
     * near-identical copies of a border radius is the drift PACKAGE-CONTRACT.md warns of.
     */
    const label = $derived(i18n.t(field.labelKey, field.label));
    const help = $derived(
        field.help === undefined ? undefined : i18n.t(field.helpKey ?? '', field.help),
    );
</script>

<div class="wired-field">
    <span class="nitro-label">{label}{field.required ? ' *' : ''}</span>
    {@render children(label)}
    {#if help}<span class="help">{help}</span>{/if}
</div>

<style>
    .wired-field {
        display: block;
    }

    .help {
        display: block;
        margin-top: 2px;
        color: rgb(255 255 255 / 0.45);
        font-size: 10px;
        line-height: 13px;
    }
</style>
