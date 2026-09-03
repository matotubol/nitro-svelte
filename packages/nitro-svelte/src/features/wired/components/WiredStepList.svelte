<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredStep } from '../projection';
    import type { WiredNodeKind } from '../vocabulary';
    import { wired } from '../wired.state.svelte';
    import WiredNodeForm from './WiredNodeForm.svelte';
    // Svelte 5 lets a component import itself; svelte:self is the deprecated spelling
    import WiredStepListSelf from './WiredStepList.svelte';

    type Props = {
        title: string;
        steps: WiredStep[];
        /** which node kinds the "add" menu offers for this list */
        kind: WiredNodeKind;
        into: 'triggers' | 'conditions' | 'steps';
        /** a nested branch renders without its own add menu — it grows from its owner */
        nested?: boolean;
    };

    const { title, steps, kind, into, nested = false }: Props = $props();

    /*
     * One section of the step list (D-W16). A branch hanging off a refusal port is the
     * same component one level down, so the nesting costs no second renderer.
     */
    const choices = $derived(
        nested
            ? []
            : [...wired.nodeTypesOfKind(kind), ...wired.nodeTypesOfKind('Control')],
    );
</script>

<section class="steps" class:nested>
    <h3>{title}</h3>

    {#each steps as step, index (step.key)}
        <article class="step">
            <header>
                <span class="type">
                    {i18n.t(
                        wired.nodeType(step.type)?.labelKey ?? step.type,
                        step.type,
                    )}
                </span>
                <button
                    type="button"
                    aria-label={i18n.t('wired.step.up', 'Move up')}
                    disabled={index === 0}
                    onclick={() => wired.moveStep(step.key, -1)}
                >
                    &uarr;
                </button>
                <button
                    type="button"
                    aria-label={i18n.t('wired.step.down', 'Move down')}
                    disabled={index === steps.length - 1}
                    onclick={() => wired.moveStep(step.key, 1)}
                >
                    &darr;
                </button>
                <button
                    type="button"
                    aria-label={i18n.t('wired.step.remove', 'Remove')}
                    onclick={() => wired.removeStep(step.key)}
                >
                    &times;
                </button>
            </header>

            <WiredNodeForm {step} />

            {#if step.branchPort && step.branch.length}
                <WiredStepListSelf
                    title={i18n.t(
                        `wired.branch.${step.branchPort}`,
                        step.branchPort === 'false' ? 'Otherwise' : 'If that failed',
                    )}
                    steps={step.branch}
                    {kind}
                    {into}
                    nested
                />
            {/if}
        </article>
    {/each}

    {#if !nested}
        <select
            value=""
            onchange={event => {
                const type = wired.nodeType(event.currentTarget.value);

                if (type) wired.addStep(type, into);

                event.currentTarget.value = '';
            }}
        >
            <option value="">{i18n.t('wired.step.add', '+ add')}</option>
            {#each choices as choice (choice.type)}
                <option value={choice.type}>
                    {i18n.t(choice.labelKey, choice.type)}
                </option>
            {/each}
        </select>
    {/if}
</section>

<style>
    .steps {
        flex: none;
    }

    .steps.nested {
        margin-top: 4px;
        padding-left: 8px;
        border-left: 2px solid var(--color-neutral-600);
    }

    h3 {
        margin: 0 0 4px;
        font-size: 12px;
        font-weight: 700;
    }

    .step {
        margin-bottom: 4px;
        padding: 4px 6px;
        border: 1px solid var(--color-neutral-600);
        border-radius: 3px;
    }

    .step header {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .type {
        flex: 1 1 auto;
        font-weight: 700;
    }

    .step header button {
        flex: none;
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
    }

    .step header button:disabled {
        cursor: default;
        opacity: 0.3;
    }

    select {
        width: 100%;
        padding: 2px 4px;
        border: 1px solid var(--color-neutral-600);
        border-radius: 3px;
        background: var(--color-neutral-900);
        color: white;
    }
</style>
