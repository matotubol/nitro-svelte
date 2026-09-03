<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';
    import WiredStepList from './WiredStepList.svelte';

    /*
     * Selectors are steps in the chain like any other (D-W5), but they answer "which
     * things" rather than "do what", so the editor gives them their own heading. The
     * steps handed down are the program's own objects, never a copy.
     */
    const model = $derived(wired.open?.model);
    const selectors = $derived(
        (model?.steps ?? []).filter(
            step => wired.nodeType(step.type)?.kind === 'Selector',
        ),
    );
</script>

{#if selectors.length}
    <WiredStepList
        title={i18n.t('wired.selectors', 'Working with')}
        steps={selectors}
        kind="Selector"
        into="steps"
    />
{/if}
