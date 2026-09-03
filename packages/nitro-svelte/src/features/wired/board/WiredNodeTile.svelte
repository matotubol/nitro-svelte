<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { FAMILY_STYLES, familyOfKind } from '../model/wiredFamily';
    import { delayOf, seconds, signalOf, summaryOf } from '../model/wiredSummary';
    import { wired } from '../wired.state.svelte';

    /*
     * A placed node as a compact wired tile (D-E17): the family's band and glyph, the
     * title, one summary line, and a meta strip for the delay chip, the signal chip and the
     * mark that something is wrong. Nothing is edited here — one click opens its dialog.
     */
    type Props = { nodeKey: string };

    const { nodeKey }: Props = $props();

    const node = $derived(wired.node(nodeKey));
    const nodeType = $derived(node ? wired.nodeType(node.type) : undefined);
    const style = $derived(FAMILY_STYLES[familyOfKind(nodeType?.kind ?? (node ? wired.typeInfo(node.type).kind : undefined))]);
    const title = $derived(nodeType ? i18n.t(nodeType.titleKey, nodeType.title) : (node?.type ?? ''));
    const summary = $derived(node ? summaryOf(node, nodeType) : '');
    const delay = $derived(node ? delayOf(node) : 0);
    const signal = $derived(node ? signalOf(node, nodeType) : undefined);
    const negated = $derived(node?.config.negate === true);
    const problems = $derived(wired.problemsAt(nodeKey));
    const selected = $derived(wired.dialog?.kind === 'node' && wired.dialog.key === nodeKey);
</script>

{#if node}
    <button
        type="button"
        class="tile"
        class:trouble={problems.length > 0}
        class:selected
        title={problems[0]}
        onclick={() => wired.openDialog({ kind: 'node', key: nodeKey, isNew: false })}
    >
        <span class="band" style:background={style.colour}>{style.glyph}</span>
        <span class="text">
            <span class="title">{negated ? i18n.t('wired.not', 'Not') + ' ' : ''}{title}</span>
            <span class="summary">{summary}</span>
        </span>
        <span class="meta">
            {#if signal}
                <span class="chip signal">{nodeType?.kind === 'Trigger' ? `${signal} →` : `→ ${signal}`}</span>
            {/if}
            {#if delay > 0}
                <span class="chip">{seconds(delay)}</span>
            {/if}
            {#if problems.length > 0}
                <span class="mark">!</span>
            {/if}
        </span>
    </button>
{/if}

<style>
    .tile {
        display: flex;
        flex: none;
        height: 38px;
        padding: 0;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.07);
        color: #ffffff;
        text-align: left;
        cursor: pointer;
        overflow: hidden;
    }

    .tile:hover {
        background: rgb(255 255 255 / 0.12);
    }

    .tile.selected {
        outline: 2px solid #21c1e2;
        outline-offset: -2px;
    }

    .tile.trouble {
        border-color: #e0523e;
    }

    .band {
        display: flex;
        width: 22px;
        flex: none;
        align-items: center;
        justify-content: center;
        color: rgb(0 0 0 / 0.7);
        font-size: 12px;
        font-weight: 700;
    }

    .text {
        display: flex;
        min-width: 0;
        flex: 1 1 auto;
        flex-direction: column;
        justify-content: center;
        gap: 1px;
        padding: 0 8px;
    }

    .title {
        overflow: hidden;
        font-size: 11px;
        font-weight: 700;
        line-height: 1.2;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .summary {
        overflow: hidden;
        color: rgb(255 255 255 / 0.6);
        font-size: 10px;
        line-height: 1.2;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .meta {
        display: flex;
        flex: none;
        align-items: center;
        gap: 4px;
        padding-right: 6px;
    }

    .chip {
        padding: 1px 5px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 8px;
        background: rgb(0 0 0 / 0.3);
        color: rgb(255 255 255 / 0.75);
        font-size: 10px;
        white-space: nowrap;
    }

    .chip.signal {
        border-color: rgb(251 168 0 / 0.6);
        color: #fba800;
    }

    .mark {
        display: flex;
        width: 14px;
        height: 14px;
        align-items: center;
        justify-content: center;
        border-radius: 7px;
        background: #e0523e;
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
    }
</style>
