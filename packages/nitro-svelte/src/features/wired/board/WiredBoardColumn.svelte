<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredFamily } from '../model/wiredFamily';
    import { FAMILY_STYLES } from '../model/wiredFamily';
    import type { WiredBoard, WiredShapeItem } from '../model/wiredLayout';
    import { wired } from '../wired.state.svelte';
    import WiredAddSlot from './WiredAddSlot.svelte';
    import WiredNodeTile from './WiredNodeTile.svelte';
    import WiredShapeItems from './WiredShapeItems.svelte';

    /*
     * One column: a header bar in the family's colour with a count and a "+", the tiles in
     * the order they run, and an add slot at the foot. The two "+" open the same chooser,
     * pre-filtered to this family (D-E7).
     */
    type Props = {
        family: WiredFamily;
        board: WiredBoard;
    };

    const { family, board }: Props = $props();

    const style = $derived(FAMILY_STYLES[family]);

    const items = $derived.by((): readonly WiredShapeItem[] => {
        switch (family) {
            case 'check':
                return board.checks;
            case 'selection':
                return board.selections;
            case 'effect':
                return board.effects;
            default:
                return [];
        }
    });

    const count = $derived(family === 'trigger' ? board.triggers.length : items.length);

    const add = () => wired.startAdd(family === 'trigger' ? { at: 'trigger' } : { at: 'chain' }, family);
</script>

<section class="column" aria-label={i18n.t(style.labelKey, style.label)}>
    <header class="head" style:border-left-color={style.colour}>
        <span class="label">{i18n.t(style.labelKey, style.label)}</span>
        {#if count > 0}
            <span class="count">{count}</span>
        {/if}
        <span class="spacer"></span>
        <button type="button" class="plus" aria-label={i18n.t(style.addKey, style.addLabel)} onclick={add}>+</button>
    </header>

    <div class="tiles">
        {#if family === 'trigger'}
            {#each board.triggers as node (node.key)}
                <WiredNodeTile nodeKey={node.key} />
            {/each}
        {:else}
            <WiredShapeItems {items} />
        {/if}

        <WiredAddSlot label={i18n.t(style.addKey, style.addLabel)} onclick={add} />
    </div>
</section>

<style>
    .column {
        display: flex;
        min-width: 0;
        flex-direction: column;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.18);
    }

    .head {
        display: flex;
        flex: none;
        align-items: center;
        gap: 6px;
        height: 24px;
        padding: 0 6px 0 8px;
        border-bottom: 1px solid rgb(0 0 0 / 0.35);
        border-left: 4px solid;
        background: rgb(255 255 255 / 0.05);
    }

    .label {
        font-weight: 700;
    }

    .count {
        padding: 0 5px;
        border-radius: 7px;
        background: rgb(255 255 255 / 0.12);
        font-size: 10px;
    }

    .spacer {
        flex: 1 1 auto;
    }

    .plus {
        width: 18px;
        height: 18px;
        padding: 0;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.1);
        color: #ffffff;
        font-weight: 700;
        line-height: 1;
        cursor: pointer;
    }

    .plus:hover {
        background: rgb(255 255 255 / 0.2);
    }

    .tiles {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 6px;
        padding: 6px;
        overflow-y: auto;
    }
</style>
