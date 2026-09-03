<script lang="ts">
    import type { WiredField as WiredFieldSchema } from '../vocabulary';
    import WiredField from './WiredField.svelte';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        onchange: (value: string | undefined) => void;
    };

    const { field, value, onchange }: Props = $props();
</script>

<WiredField {field}>
    {#snippet children(label: string)}
        <select
            class="nitro-field"
            aria-label={label}
            value={typeof value === 'string' ? value : ''}
            onchange={event => onchange(event.currentTarget.value || undefined)}
        >
            {#if !field.required}
                <option value=""></option>
            {/if}
            {#each field.choices as choice (choice)}
                <option value={choice}>{choice}</option>
            {/each}
        </select>
    {/snippet}
</WiredField>
