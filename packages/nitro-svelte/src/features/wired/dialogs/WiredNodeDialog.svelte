<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import { FAMILY_STYLES, familyOfKind } from '../model/wiredFamily';
    import { removalCount } from '../model/wiredGraph';
    import type { WiredDialog } from '../wired.state.svelte';
    import { wired } from '../wired.state.svelte';
    import WiredNodeFields from './WiredNodeFields.svelte';

    /*
     * One block's dialog (D-E11, D-E31): a window of its own with the family band in the
     * title bar, the fields the schema publishes, and Cancel / Save. It is draggable and
     * stays open while the room answers one of its fields (D-E40): clicking into the dialog
     * makes it the one the room answers. The draft lives in the state so the room can write
     * a pick straight into it; the program takes it only on Save, so a Cancel changes nothing.
     */
    type Props = {
        dialog: Extract<WiredDialog, { kind: 'node' }>;
        x: number;
        y: number;
    };

    const { dialog, x, y }: Props = $props();

    const node = $derived(wired.node(dialog.key));
    const nodeType = $derived(node ? wired.nodeType(node.type) : undefined);
    const style = $derived(FAMILY_STYLES[familyOfKind(nodeType?.kind)]);
    const program = $derived(wired.open?.program);

    const problems = $derived(wired.problemsAt(dialog.key));
    const goingWith = $derived(program ? removalCount(program, dialog.key) : 0);
</script>

{#if node && nodeType}
    <FloatingPanel
        id="wired"
        instance={dialog.instance}
        title={i18n.t(nodeType.titleKey, nodeType.title)}
        initialX={x}
        initialY={y}
        width={380}
        accent={style.colour}
        onclose={() => wired.closeDialog(dialog.instance)}
        onactivate={() => wired.focusDialog(dialog.instance)}
    >
        <div class="dialog">
            {#if nodeType.description}
                <p class="description">
                    {i18n.t(nodeType.descriptionKey ?? '', nodeType.description)}
                </p>
            {/if}

            <WiredNodeFields
                {nodeType}
                nodeKey={dialog.key}
                instance={dialog.instance}
                config={dialog.draft.config}
                override={dialog.draft.override}
                onchange={(
                    config: Readonly<Record<string, unknown>>,
                    override: boolean,
                ) => wired.setDraft(dialog.instance, config, override)}
            />

            {#if problems.length > 0 && !dialog.isNew}
                <ul class="problems">
                    {#each problems as problem (problem)}
                        <li>{problem}</li>
                    {/each}
                </ul>
            {/if}

            <div class="actions">
                {#if !dialog.isNew}
                    <button
                        type="button"
                        class="nitro-button quiet"
                        aria-label={i18n.t('wired.move.up', 'Move up')}
                        onclick={() => wired.move(dialog.key, -1)}>▲</button
                    >
                    <button
                        type="button"
                        class="nitro-button quiet"
                        aria-label={i18n.t('wired.move.down', 'Move down')}
                        onclick={() => wired.move(dialog.key, 1)}>▼</button
                    >
                    <button
                        type="button"
                        class="nitro-button quiet"
                        onclick={() => wired.remove(dialog.key)}
                    >
                        {i18n.t('generic.delete', 'Delete')}{goingWith > 0
                            ? ` (+${String(goingWith)})`
                            : ''}
                    </button>
                {/if}
                <span class="spacer"></span>
                <button
                    type="button"
                    class="nitro-button"
                    onclick={() => wired.closeDialog(dialog.instance)}
                >
                    {i18n.t('generic.cancel', 'Cancel')}
                </button>
                <button
                    type="button"
                    class="nitro-button nitro-button-primary"
                    onclick={() => wired.saveDialog(dialog.instance)}
                >
                    {i18n.t('generic.save', 'Save')}
                </button>
            </div>
        </div>
    </FloatingPanel>
{/if}

<style>
    .dialog {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12px;
        line-height: 1.45;
    }

    .description {
        margin: 0;
        color: rgb(255 255 255 / 0.6);
    }

    .problems {
        margin: 0;
        padding: 6px 8px 6px 20px;
        border: 1px solid rgb(224 82 62 / 0.6);
        border-radius: 3px;
        color: #ff9a8b;
    }

    .actions {
        display: flex;
        align-items: center;
        gap: 6px;
        padding-top: 4px;
    }

    .spacer {
        flex: 1 1 auto;
    }

    .quiet {
        background: transparent;
    }
</style>
