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
     *
     * The add menu is grouped into the drawers the server named and every entry reads as
     * its title (D-W23) — "Teleport", not "effect.relocate".
     */
    const drawers = $derived(
        nested ? [] : wired.nodeTypesByCategory([kind, 'Control']),
    );

    /** A step's own title and one-line description, translated where this client can. */
    const headingOf = (type: string) => {
        const nodeType = wired.nodeType(type);

        if (!nodeType) return { title: type, description: undefined };

        return {
            title: i18n.t(nodeType.titleKey, nodeType.title),
            description: nodeType.description
                ? i18n.t(nodeType.descriptionKey ?? '', nodeType.description)
                : undefined,
        };
    };
</script>

<section class="steps" class:nested>
    {#if !nested}
        <header class="section-head">
            <span class="caption">{title}</span>
        </header>
    {/if}

    {#each steps as step, index (step.key)}
        {@const heading = headingOf(step.type)}
        <article class="step">
            <header class="step-head">
                <span class="type">{heading.title}</span>
                <button
                    type="button"
                    class="control"
                    aria-label={i18n.t('wired.step.up', 'Move up')}
                    disabled={index === 0}
                    onclick={() => wired.moveStep(step.key, -1)}
                >
                    &uarr;
                </button>
                <button
                    type="button"
                    class="control"
                    aria-label={i18n.t('wired.step.down', 'Move down')}
                    disabled={index === steps.length - 1}
                    onclick={() => wired.moveStep(step.key, 1)}
                >
                    &darr;
                </button>
                <button
                    type="button"
                    class="control"
                    aria-label={i18n.t('wired.step.remove', 'Remove')}
                    onclick={() => wired.removeStep(step.key)}
                >
                    &times;
                </button>
            </header>

            {#if heading.description}
                <p class="what">{heading.description}</p>
            {/if}

            <WiredNodeForm {step} />

            {#if step.branchPort && step.branch.length}
                <WiredStepListSelf
                    title={step.branchPort}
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
            class="nitro-field add"
            aria-label={i18n.t('wired.step.add', 'Add a step')}
            value=""
            onchange={event => {
                const type = wired.nodeType(event.currentTarget.value);

                if (type) wired.addStep(type, into);

                event.currentTarget.value = '';
            }}
        >
            <option value="">{i18n.t('wired.step.add', 'Add a step')}</option>
            {#each drawers as drawer (drawer.category)}
                <optgroup
                    label={i18n.t(`wired.category.${drawer.category}`, drawer.category)}
                >
                    {#each drawer.types as choice (choice.type)}
                        <option value={choice.type}>
                            {i18n.t(choice.titleKey, choice.title)}
                        </option>
                    {/each}
                </optgroup>
            {/each}
        </select>
    {/if}
</section>

<style>
    .steps {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 4px;
    }

    /* a refusal branch reads as what hangs off the step above it, not as a section */
    .steps.nested {
        margin-top: 6px;
        padding-left: 8px;
        border-left: 2px solid rgb(255 255 255 / 0.16);
    }

    .section-head {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 2px 2px 2px 0;
    }

    .caption {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        color: rgb(255 255 255 / 0.85);
        font-size: 11px;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .step {
        padding: 5px 6px 6px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
    }

    .step-head {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .type {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .what {
        margin: 1px 0 0;
        color: rgb(255 255 255 / 0.5);
        font-size: 10px;
        line-height: 13px;
    }

    .control {
        display: flex;
        flex: none;
        align-items: center;
        padding: 0 3px;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        opacity: 0.6;
    }

    .control:hover:not(:disabled) {
        opacity: 1;
    }

    .control:disabled {
        cursor: default;
        opacity: 0.25;
    }

    .add {
        margin-top: 1px;
    }
</style>
