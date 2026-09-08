<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { FAMILY_STYLES, familyOfKind } from '../model/wiredFamily';
    import { summaryOf } from '../model/wiredSummary';
    import type { WiredReadOnly as ReadOnly } from '../wired.state.svelte';
    import { wired } from '../wired.state.svelte';

    /*
     * A program written in a shape the script cannot tell the truth about (D-E26): every
     * node is still shown, in its family's colours, with the reason on top; nothing is
     * editable and nothing is rewritten.
     */
    type Props = { readOnly: ReadOnly };

    const { readOnly }: Props = $props();
</script>

<div class="read-only">
    <p class="reason">
        {i18n.t('wired.readonly', 'This program cannot be edited here')}: {readOnly.reason}
    </p>

    <div class="nodes">
        {#each readOnly.nodes as node (node.key)}
            {@const nodeType = wired.nodeType(node.type)}
            {@const style =
                FAMILY_STYLES[
                    familyOfKind(nodeType?.kind ?? wired.typeInfo(node.type).kind)
                ]}
            <div class="node">
                <span
                    class="word"
                    style:color={style.colour}
                    style:border-color={style.colour}
                    >{i18n.t(style.wordKey, style.word)}</span
                >
                <span class="text">
                    <span class="title"
                        >{nodeType
                            ? i18n.t(nodeType.titleKey, nodeType.title)
                            : node.type}</span
                    >
                    <span class="summary">{summaryOf(node, nodeType)}</span>
                </span>
            </div>
        {/each}
    </div>
</div>

<style>
    .read-only {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 8px;
        padding: 8px;
        overflow: auto;
    }

    .reason {
        margin: 0;
        color: #ffd23f;
    }

    .nodes {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .node {
        display: flex;
        height: 38px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.06);
        overflow: hidden;
    }

    .word {
        display: flex;
        width: 56px;
        flex: none;
        align-items: center;
        justify-content: flex-end;
        padding-right: 6px;
        border-right: 3px solid;
        background: rgb(0 0 0 / 0.25);
        font-size: 10px;
        font-weight: 700;
    }

    .text {
        display: flex;
        min-width: 0;
        flex-direction: column;
        justify-content: center;
        padding: 0 8px;
    }

    .title {
        overflow: hidden;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .summary {
        overflow: hidden;
        color: rgb(255 255 255 / 0.6);
        font-size: 10px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
