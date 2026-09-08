<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { FAMILY_STYLES } from '../model/wiredFamily';
    import type { WiredProgram } from '../model/wiredLayout';
    import { wired } from '../wired.state.svelte';
    import WiredAddSlot from './WiredAddSlot.svelte';
    import WiredNodeTile from './WiredNodeTile.svelte';
    import WiredScriptItems from './WiredScriptItems.svelte';

    /*
     * One program as one script (D-E30): the triggers at the top, then the blocks in the
     * order the room runs them, top to bottom. Nothing is grouped by family and nothing
     * is drawn for a family that is not there — a "+" after any block adds whatever the
     * author wants next, and the foot of the script takes the next step.
     */
    type Props = { program: WiredProgram };

    const { program }: Props = $props();
</script>

<div class="script">
    <section
        class="triggers"
        aria-label={i18n.t(FAMILY_STYLES.trigger.labelKey, FAMILY_STYLES.trigger.label)}
    >
        {#each program.shape.triggers as key (key)}
            <WiredNodeTile nodeKey={key} />
        {/each}
        <WiredAddSlot
            label={i18n.t(FAMILY_STYLES.trigger.addKey, FAMILY_STYLES.trigger.addLabel)}
            onclick={() => wired.startAdd({ at: 'trigger' }, 'trigger')}
        />
    </section>

    <div class="rule"></div>

    <WiredScriptItems items={program.shape.chain} end={{ at: 'end' }} family="effect" />
</div>

<style>
    .script {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 6px;
        padding: 8px;
        overflow-y: auto;
    }

    .triggers {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .rule {
        height: 1px;
        margin: 2px 0;
        background: rgb(255 255 255 / 0.12);
    }
</style>
