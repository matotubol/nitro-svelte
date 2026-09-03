<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';
    import ModalDialog from '#base/ui/ModalDialog.svelte';

    import { FAMILY_STYLES, familyOfKind } from '../model/wiredFamily';
    import { removalCount } from '../model/wiredGraph';
    import { wired } from '../wired.state.svelte';
    import WiredNodeFields from './WiredNodeFields.svelte';

    /*
     * One tile's dialog (D-E11): the family band in the title bar, the fields the schema
     * publishes, and Cancel / Save. The draft lives here and nowhere else until Save hands
     * it to the state, so a Cancel — or a pick that goes nowhere — changes nothing.
     */
    type Props = {
        nodeKey: string;
        isNew: boolean;
    };

    const { nodeKey, isNew }: Props = $props();

    const node = $derived(wired.node(nodeKey));
    const nodeType = $derived(node ? wired.nodeType(node.type) : undefined);
    const style = $derived(FAMILY_STYLES[familyOfKind(nodeType?.kind)]);
    const program = $derived(wired.open?.program);

    // initial-value capture is intentional: the dialog is re-keyed per node by its owner
    // svelte-ignore state_referenced_locally
    let config = $state<Record<string, unknown>>({ ...(wired.node(nodeKey)?.config ?? {}) });
    // svelte-ignore state_referenced_locally
    let override = $state(wired.node(nodeKey)?.override ?? false);

    const problems = $derived(wired.problemsAt(nodeKey));
    const goingWith = $derived(program ? removalCount(program, nodeKey) : 0);

    const save = () => wired.saveNode(nodeKey, config, override);
</script>

{#if node && nodeType}
    <!-- busy while the room is being asked: a click in the room must not dismiss the dialog it answers -->
    <ModalDialog
        title={i18n.t(nodeType.titleKey, nodeType.title)}
        width={380}
        accent={style.colour}
        busy={roomPick.isPicking}
        onclose={() => wired.closeDialog()}
    >
        <div class="dialog">
            {#if nodeType.description}
                <p class="description">{i18n.t(nodeType.descriptionKey ?? '', nodeType.description)}</p>
            {/if}

            <WiredNodeFields {nodeType} {nodeKey} bind:config bind:override />

            {#if problems.length > 0 && !isNew}
                <ul class="problems">
                    {#each problems as problem (problem)}
                        <li>{problem}</li>
                    {/each}
                </ul>
            {/if}
        </div>

        {#snippet actions()}
            {#if !isNew}
                <button type="button" class="nitro-button quiet" onclick={() => wired.move(nodeKey, -1)}>▲</button>
                <button type="button" class="nitro-button quiet" onclick={() => wired.move(nodeKey, 1)}>▼</button>
                <button type="button" class="nitro-button quiet" onclick={() => wired.remove(nodeKey)}>
                    {i18n.t('generic.delete', 'Delete')}{goingWith > 0 ? ` (+${String(goingWith)})` : ''}
                </button>
                <span class="spacer"></span>
            {/if}
            <button type="button" class="nitro-button" onclick={() => wired.closeDialog()}>
                {i18n.t('generic.cancel', 'Cancel')}
            </button>
            <button type="button" class="nitro-button nitro-button-primary" onclick={save}>
                {i18n.t('generic.save', 'Save')}
            </button>
        {/snippet}
    </ModalDialog>
{/if}

<style>
    .dialog {
        display: flex;
        flex-direction: column;
        gap: 8px;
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

    .spacer {
        flex: 1 1 auto;
    }

    .quiet {
        background: transparent;
    }
</style>
