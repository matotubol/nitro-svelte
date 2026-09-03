<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredField as WiredFieldSchema } from '../vocabulary';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        onchange: (value: boolean) => void;
    };

    const { field, value, onchange }: Props = $props();

    /* A yes/no reads as its own sentence, so it keeps the label beside the box. */
    const label = $derived(i18n.t(field.labelKey, field.label));
    const help = $derived(
        field.help === undefined ? undefined : i18n.t(field.helpKey ?? '', field.help),
    );
</script>

<div class="wired-field">
    <label class="check">
        <input
            type="checkbox"
            checked={value === true}
            onchange={event => onchange(event.currentTarget.checked)}
        />
        {label}
    </label>
    {#if help}<span class="help">{help}</span>{/if}
</div>

<style>
    .check {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
    }

    .help {
        display: block;
        margin-top: 2px;
        color: rgb(255 255 255 / 0.45);
        font-size: 10px;
        line-height: 13px;
    }
</style>
