<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredStep } from '../projection';
    import { wired } from '../wired.state.svelte';
    import WiredFieldBinding from './WiredFieldBinding.svelte';
    import WiredFieldBool from './WiredFieldBool.svelte';
    import WiredFieldChoice from './WiredFieldChoice.svelte';
    import WiredFieldNumber from './WiredFieldNumber.svelte';
    import WiredFieldPicks from './WiredFieldPicks.svelte';
    import WiredFieldText from './WiredFieldText.svelte';
    import WiredFieldVariable from './WiredFieldVariable.svelte';

    type Props = { step: WiredStep };

    const { step }: Props = $props();

    /*
     * One node's config, rendered entirely from the vocabulary the server published
     * (D-W15): there is no per-node code anywhere in this feature, so a node type shipped
     * on the server appears here on the next connect. A type this client has never heard
     * of says so rather than silently dropping the author's config.
     */
    const nodeType = $derived(wired.nodeType(step.type));

    const set = (field: string, value: unknown) =>
        wired.setConfigValue(step.key, field, value);
</script>

{#if !nodeType}
    <p class="unknown">
        {i18n.t(
            'wired.node.unknown',
            'This room runs a node type this client does not know:',
        )}
        {step.type}
    </p>
{:else}
    <div class="fields">
        {#each nodeType.fields as field (field.name)}
            {@const label = i18n.t(field.labelKey, field.name)}
            {@const value = step.config[field.name]}

            {#if field.kind === 'Bool'}
                <WiredFieldBool
                    {label}
                    {value}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Choice'}
                <WiredFieldChoice
                    {label}
                    {value}
                    choices={field.choices}
                    required={field.required}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Text'}
                <WiredFieldText
                    {label}
                    {value}
                    max={field.max}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Binding'}
                <WiredFieldBinding
                    {label}
                    {value}
                    kinds={field.bindingKinds}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Variable'}
                <WiredFieldVariable
                    {label}
                    {value}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Tile' || field.kind === 'TileSet' || field.kind === 'FurniPicks' || field.kind === 'PlayerPicks'}
                <WiredFieldPicks
                    {label}
                    {value}
                    kind={field.kind}
                    stepKey={step.key}
                    fieldName={field.name}
                />
            {:else}
                <WiredFieldNumber
                    {label}
                    {value}
                    kind={field.kind}
                    min={field.min}
                    max={field.max}
                    onchange={next => set(field.name, next)}
                />
            {/if}
        {/each}
    </div>
{/if}

<style>
    .fields {
        display: flex;
        flex-direction: column;
        gap: 3px;
        margin-top: 4px;
    }

    .unknown {
        margin: 4px 0 0;
        opacity: 0.7;
    }
</style>
