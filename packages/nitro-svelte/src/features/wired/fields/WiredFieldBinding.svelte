<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import type { WiredBindingOption } from '../model/wiredBindings';
    import { bindingsFor } from '../model/wiredBindings';
    import type { WiredField } from '../model/wiredVocabulary';

    /*
     * A `$name` the node reads: a list of what the frame actually carries here, filtered
     * to the kinds the field accepts and said as sentences (D-E29), never a text box. A
     * field that NAMES a new binding (a selection's `as`) is the one place a name is typed,
     * with the `$` kept.
     */
    type Props = {
        value: unknown;
        field: WiredField;
        offered: readonly WiredBindingOption[];
        onchange: (value: string) => void;
    };

    const { value, field, offered, onchange }: Props = $props();

    const current = $derived(typeof value === 'string' ? value : '');
    const options = $derived(bindingsFor(offered, field.bindingKinds));

    const named = (raw: string) =>
        onchange('$' + raw.replace(/^\$+/, '').replace(/[^\w]/g, '_'));
</script>

{#if field.produces}
    <input
        type="text"
        class="nitro-field"
        value={current}
        placeholder="$name"
        oninput={event => named(event.currentTarget.value)}
    />
{:else if options.length === 0}
    <span class="none"
        >{i18n.t('wired.binding.none', 'Nothing before this produces one')}</span
    >
{:else}
    <select
        class="nitro-field"
        value={current}
        onchange={event => onchange(event.currentTarget.value)}
    >
        {#if !options.some(option => option.name === current)}
            <option value="">{i18n.t('wired.binding.unset', 'none')}</option>
        {/if}
        {#each options as option (option.name)}
            <option value={option.name}>{option.label}</option>
        {/each}
    </select>
{/if}

<style>
    .none {
        color: rgb(255 255 255 / 0.5);
    }
</style>
