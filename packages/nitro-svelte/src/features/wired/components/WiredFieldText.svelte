<script lang="ts">
    import type { WiredField as WiredFieldSchema } from '../vocabulary';
    import WiredField from './WiredField.svelte';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        onchange: (value: string) => void;
    };

    const { field, value, onchange }: Props = $props();
</script>

<WiredField {field}>
    {#snippet children(label: string)}
        <input
            class="nitro-field"
            type="text"
            aria-label={label}
            maxlength={field.max}
            value={typeof value === 'string' ? value : ''}
            oninput={event => onchange(event.currentTarget.value)}
        />
    {/snippet}
</WiredField>
