<script lang="ts">
    import type { WiredField as WiredFieldSchema } from '../vocabulary';
    import { wired } from '../wired.state.svelte';
    import WiredField from './WiredField.svelte';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        onchange: (value: string | undefined) => void;
    };

    const { field, value, onchange }: Props = $props();

    /* The room's own declared names — a variable the room does not have is a refusal. */
    const names = $derived(wired.variables.map(variable => variable.name));
</script>

<WiredField {field}>
    {#snippet children(label: string)}
        <select
            class="nitro-field"
            aria-label={label}
            value={typeof value === 'string' ? value : ''}
            onchange={event => onchange(event.currentTarget.value || undefined)}
        >
            <option value=""></option>
            {#each names as name (name)}
                <option value={name}>{name}</option>
            {/each}
        </select>
    {/snippet}
</WiredField>
