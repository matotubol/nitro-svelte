<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { bindingsAt } from '../model/wiredBindings';
    import type { WiredNodeType } from '../model/wiredVocabulary';
    import { wired } from '../wired.state.svelte';
    import WiredField from '../fields/WiredField.svelte';
    import WiredFieldBinding from '../fields/WiredFieldBinding.svelte';
    import WiredFieldBool from '../fields/WiredFieldBool.svelte';
    import WiredFieldChoice from '../fields/WiredFieldChoice.svelte';
    import WiredFieldDuration from '../fields/WiredFieldDuration.svelte';
    import WiredFieldNumber from '../fields/WiredFieldNumber.svelte';
    import WiredFieldPicks from '../fields/WiredFieldPicks.svelte';
    import WiredFieldSubject from '../fields/WiredFieldSubject.svelte';
    import WiredFieldText from '../fields/WiredFieldText.svelte';
    import WiredFieldVariable from '../fields/WiredFieldVariable.svelte';

    /*
     * A block's form, rendered entirely from the vocabulary (D-W15): one control per field
     * kind and no per-node code, so a type the server ships tomorrow gets its dialog with no
     * client release. The kind's common fields come last; a group's member list is not a
     * control at all — the script's box holds it.
     */
    type Props = {
        nodeType: WiredNodeType;
        nodeKey: string;
        /** the dialog these fields belong to, so a new selection knows where to hand its name */
        instance: string;
        config: Readonly<Record<string, unknown>>;
        override: boolean;
        onchange: (config: Readonly<Record<string, unknown>>, override: boolean) => void;
    };

    const { nodeType, nodeKey, instance, config, override, onchange }: Props = $props();

    const program = $derived(wired.open?.program);
    const offered = $derived(program ? bindingsAt(program, nodeKey, wired.vocabulary) : []);
    const fields = $derived(nodeType.fields.filter(field => field.kind !== 'NodeList'));
    const firstCommon = $derived(fields.find(field => field.common)?.name);

    const set = (name: string, value: unknown) => onchange({ ...config, [name]: value }, override);

    const newSelection = (name: string) =>
        wired.startAdd({ at: 'before', key: nodeKey }, 'selection', { instance, field: name });
</script>

<div class="fields">
    {#each fields as field (field.name)}
        {@const label = i18n.t(field.labelKey, field.label)}
        {@const value = config[field.name]}
        <WiredField {label} divider={field.name === firstCommon}>
            {#if field.kind === 'Bool'}
                <WiredFieldBool {label} {value} onchange={next => set(field.name, next)} />
            {:else if field.kind === 'Choice'}
                <WiredFieldChoice {value} choices={field.choices} onchange={next => set(field.name, next)} />
            {:else if field.kind === 'Text'}
                <WiredFieldText {value} max={field.max} onchange={next => set(field.name, next)} />
            {:else if field.kind === 'Duration'}
                <WiredFieldDuration {value} min={field.min} max={field.max} onchange={next => set(field.name, next)} />
            {:else if field.kind === 'Int' || field.kind === 'Decimal'}
                <WiredFieldNumber {value} kind={field.kind} min={field.min} max={field.max} onchange={next => set(field.name, next)} />
            {:else if field.kind === 'Binding'}
                <WiredFieldBinding {value} {field} {offered} onchange={next => set(field.name, next)} />
            {:else if field.kind === 'Subject'}
                <WiredFieldSubject
                    {value}
                    {field}
                    {label}
                    {offered}
                    onchange={next => set(field.name, next)}
                    onnew={() => newSelection(field.name)}
                />
            {:else if field.kind === 'Variable'}
                <WiredFieldVariable {value} onchange={next => set(field.name, next)} />
            {:else}
                <WiredFieldPicks {value} kind={field.kind} {label} onchange={next => set(field.name, next)} />
            {/if}
        </WiredField>
    {/each}

    {#if nodeType.kind === 'Trigger'}
        <WiredField label={i18n.t('wired.field.override', 'Take over')} divider={firstCommon === undefined}>
            <WiredFieldBool
                label={i18n.t('wired.field.override.help', 'Other programs stand down for this event')}
                value={override}
                onchange={(next: boolean) => onchange(config, next)}
            />
        </WiredField>
    {/if}
</div>

<style>
    .fields {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
</style>
