<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { bindingsAt } from '../model/wiredBindings';
    import type { WiredField, WiredNodeType } from '../model/wiredVocabulary';
    import { isDefaultValue } from '../model/wiredVocabulary';
    import { wired } from '../wired.state.svelte';
    import WiredField_ from '../fields/WiredField.svelte';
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
     * client release. The kind's common fields come last among the plain ones; the fields
     * the schema marks advanced (D-E39) fold away under one line, shut unless one of them
     * was changed. A group's member list is not a control at all — the script's box holds it.
     */
    type Props = {
        nodeType: WiredNodeType;
        nodeKey: string;
        /** the dialog these fields belong to, which the room answers for (D-E40) */
        instance: string;
        config: Readonly<Record<string, unknown>>;
        override: boolean;
        onchange: (
            config: Readonly<Record<string, unknown>>,
            override: boolean,
        ) => void;
    };

    const { nodeType, nodeKey, instance, config, override, onchange }: Props = $props();

    const program = $derived(wired.open?.program);
    const offered = $derived(
        program ? bindingsAt(program, nodeKey, wired.vocabulary) : [],
    );
    const fields = $derived(nodeType.fields.filter(field => field.kind !== 'NodeList'));
    const plain = $derived(fields.filter(field => !field.advanced));
    const advanced = $derived(fields.filter(field => field.advanced));
    const firstCommon = $derived(plain.find(field => field.common)?.name);

    // opened once, on what the block held when its dialog opened; the author owns it after
    // svelte-ignore state_referenced_locally
    let advancedOpen = $state(
        advanced.some(field => !isDefaultValue(field, config[field.name])),
    );

    const set = (name: string, value: unknown) => {
        const next: Record<string, unknown> = { ...config };

        if (value === undefined) delete next[name];
        else next[name] = value;

        onchange(next, override);
    };
</script>

{#snippet control(field: WiredField)}
    {@const label = i18n.t(field.labelKey, field.label)}
    {@const value = config[field.name]}
    <WiredField_ {label} divider={field.name === firstCommon}>
        {#if field.kind === 'Bool'}
            <WiredFieldBool {label} {value} onchange={next => set(field.name, next)} />
        {:else if field.kind === 'Choice'}
            <WiredFieldChoice
                {value}
                choices={field.choices}
                onchange={next => set(field.name, next)}
            />
        {:else if field.kind === 'Text'}
            <WiredFieldText
                {value}
                max={field.max}
                onchange={next => set(field.name, next)}
            />
        {:else if field.kind === 'Duration'}
            <WiredFieldDuration
                {value}
                min={field.min}
                max={field.max}
                onchange={next => set(field.name, next)}
            />
        {:else if field.kind === 'Int' || field.kind === 'Decimal'}
            <WiredFieldNumber
                {value}
                kind={field.kind}
                min={field.min}
                max={field.max}
                onchange={next => set(field.name, next)}
            />
        {:else if field.kind === 'Binding'}
            <WiredFieldBinding
                {value}
                {field}
                {offered}
                onchange={next => set(field.name, next)}
            />
        {:else if field.kind === 'Subject'}
            <WiredFieldSubject
                {instance}
                {value}
                {field}
                {offered}
                onchange={next => set(field.name, next)}
            />
        {:else if field.kind === 'Variable'}
            <WiredFieldVariable {value} onchange={next => set(field.name, next)} />
        {:else}
            <WiredFieldPicks
                {instance}
                {value}
                {field}
                onchange={next => set(field.name, next)}
            />
        {/if}
        {#if field.help}
            <span class="help">{i18n.t(field.helpKey ?? '', field.help)}</span>
        {/if}
    </WiredField_>
{/snippet}

<div class="fields">
    {#each plain as field (field.name)}
        {@render control(field)}
    {/each}

    {#if nodeType.kind === 'Trigger'}
        <WiredField_
            label={i18n.t('wired.field.override', 'Take over')}
            divider={firstCommon === undefined}
        >
            <WiredFieldBool
                label={i18n.t(
                    'wired.field.override.help',
                    'Other programs stand down for this event',
                )}
                value={override}
                onchange={(next: boolean) => onchange(config, next)}
            />
        </WiredField_>
    {/if}

    {#if advanced.length > 0}
        <details class="advanced" bind:open={advancedOpen}>
            <summary>{i18n.t('wired.field.advanced', 'Advanced')}</summary>
            <div class="fields">
                {#each advanced as field (field.name)}
                    {@render control(field)}
                {/each}
            </div>
        </details>
    {/if}
</div>

<style>
    .fields {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .help {
        color: rgb(255 255 255 / 0.5);
        font-size: 10px;
    }

    .advanced {
        margin-top: 4px;
        padding-top: 6px;
        border-top: 1px solid rgb(0 0 0 / 0.35);
    }

    .advanced summary {
        color: rgb(255 255 255 / 0.6);
        font-size: 11px;
        cursor: pointer;
        user-select: none;
    }

    .advanced summary:hover {
        color: #ffffff;
    }

    .advanced[open] summary {
        margin-bottom: 6px;
    }
</style>
