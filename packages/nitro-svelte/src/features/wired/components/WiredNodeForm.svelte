<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { bindingsAt, bindingsFor } from '../bindings';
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
    const model = $derived(wired.open?.model);

    /** What the frame carries where this step sits — the binding fields choose from it. */
    const available = $derived(
        model ? bindingsAt(model, step.key, wired.vocabulary) : [],
    );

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
            {@const value = step.config[field.name]}

            {#if field.kind === 'Bool'}
                <WiredFieldBool
                    {field}
                    {value}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Choice'}
                <WiredFieldChoice
                    {field}
                    {value}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Text'}
                <WiredFieldText
                    {field}
                    {value}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Binding'}
                <WiredFieldBinding
                    {field}
                    {value}
                    options={bindingsFor(available, field.bindingKinds)}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Variable'}
                <WiredFieldVariable
                    {field}
                    {value}
                    onchange={next => set(field.name, next)}
                />
            {:else if field.kind === 'Tile' || field.kind === 'TileSet' || field.kind === 'Furni' || field.kind === 'FurniPicks' || field.kind === 'FurniDefinition' || field.kind === 'PlayerPicks'}
                <WiredFieldPicks {field} {value} stepKey={step.key} />
            {:else}
                <WiredFieldNumber
                    {field}
                    {value}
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
        gap: 6px;
        margin-top: 5px;
    }

    .unknown {
        margin: 4px 0 0;
        color: rgb(255 255 255 / 0.5);
        font-size: 11px;
    }
</style>
