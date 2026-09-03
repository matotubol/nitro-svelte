<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredBindingOption } from '../bindings';
    import type { WiredField as WiredFieldSchema } from '../vocabulary';
    import WiredField from './WiredField.svelte';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        /** the bindings this step may read, already filtered to what the field accepts */
        options: readonly WiredBindingOption[];
        onchange: (value: string | undefined) => void;
    };

    const { field, value, options, onchange }: Props = $props();

    /*
     * A binding is chosen, never typed (D-W23): the projection knows what the frame
     * carries where this step sits and the vocabulary knows what each node puts there,
     * so the author picks from what exists instead of guessing a $name the compiler will
     * refuse. A name a document already holds that nothing upstream produces is still
     * offered — as itself, marked — so opening someone else's program never silently
     * rewrites it.
     */
    const chosen = $derived(typeof value === 'string' ? value : '');
    const orphan = $derived(
        chosen !== '' && !options.some(option => option.name === chosen),
    );
</script>

<WiredField {field}>
    {#snippet children(label: string)}
        {#if field.produces}
            <input
                class="nitro-field"
                type="text"
                aria-label={label}
                placeholder="$name"
                value={chosen}
                oninput={event => onchange(event.currentTarget.value || undefined)}
            />
        {:else}
            <select
                class="nitro-field"
                aria-label={label}
                value={chosen}
                onchange={event => onchange(event.currentTarget.value || undefined)}
            >
                {#if !field.required || chosen === ''}
                    <option value=""></option>
                {/if}
                {#each options as option (option.name)}
                    <option value={option.name}>{option.name} — {option.from}</option>
                {/each}
                {#if orphan}
                    <option value={chosen}>
                        {chosen} — {i18n.t(
                            'wired.binding.missing',
                            'nothing above produces this',
                        )}
                    </option>
                {/if}
            </select>
        {/if}
        {#if !field.produces && options.length === 0 && !orphan}
            <span class="empty">
                {i18n.t(
                    'wired.binding.none',
                    'No step above this one produces anything it can use yet.',
                )}
            </span>
        {/if}
    {/snippet}
</WiredField>

<style>
    .empty {
        display: block;
        margin-top: 2px;
        color: rgb(255 255 255 / 0.45);
        font-size: 10px;
        line-height: 13px;
    }
</style>
