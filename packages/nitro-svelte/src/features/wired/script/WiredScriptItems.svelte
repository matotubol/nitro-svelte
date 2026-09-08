<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import type { WiredFamily } from '../model/wiredFamily';
    import { FAMILY_STYLES, familyOfKind } from '../model/wiredFamily';
    import type { WiredPlacement } from '../model/wiredGraph';
    import type { WiredShapeItem } from '../model/wiredLayout';
    import { branchPort } from '../model/wiredLayout';
    import { continuesRun } from '../model/wiredRun';
    import { wired } from '../wired.state.svelte';
    import WiredAddSlot from './WiredAddSlot.svelte';
    import WiredNestBox from './WiredNestBox.svelte';
    import WiredNodeTile from './WiredNodeTile.svelte';

    /*
     * A run of blocks: each is a tile, a tile with members or an otherwise chain is followed
     * by the box that holds them, and between any two blocks sits a slim "+" that inserts
     * right there (D-E30). Recursive, because a box holds runs too. The wide slot at the
     * foot adds the run's next step.
     */
    type Props = {
        items: readonly WiredShapeItem[];
        /** where the foot slot puts a block */
        end: WiredPlacement;
        /** which chooser tab the foot slot opens on */
        family: WiredFamily;
    };

    const { items, end, family }: Props = $props();

    const isGroup = (key: string): boolean =>
        wired
            .nodeType(wired.node(key)?.type ?? '')
            ?.fields.some(field => field.kind === 'NodeList') ?? false;

    const hasBranch = (key: string): boolean => {
        const node = wired.node(key);

        return (
            node !== undefined &&
            branchPort(wired.typeInfo(node.type).ports) !== undefined
        );
    };

    /** The tab the chooser opens on after a block: the block's own family, a pause counting as an effect. */
    const familyAfter = (key: string): WiredFamily => {
        const node = wired.node(key);
        const own = familyOfKind(node ? wired.typeInfo(node.type).kind : undefined);

        return own === 'flow' || own === 'trigger' ? 'effect' : own;
    };

    // inside a group only checks land, so the insert after a member stays a check
    const insertAfter = (key: string) =>
        wired.startAdd(
            { at: 'after', key },
            family === 'check' ? 'check' : familyAfter(key),
        );

    const footLabel = $derived(
        family === 'check'
            ? i18n.t(FAMILY_STYLES.check.addKey, FAMILY_STYLES.check.addLabel)
            : i18n.t('wired.add.step', 'Add a step'),
    );
</script>

{#each items as item, index (item.key)}
    <WiredNodeTile
        nodeKey={item.key}
        continued={continuesRun(
            items,
            index,
            key => wired.node(key),
            wired.typeInfo,
            isGroup,
        )}
    />

    {#if item.members.length > 0 || isGroup(item.key)}
        <WiredNestBox kind="members" owner={item} />
    {/if}

    {#if item.otherwise.length > 0}
        <WiredNestBox kind="otherwise" owner={item} />
    {:else if hasBranch(item.key)}
        <div class="otherwise-slot">
            <WiredAddSlot
                label={i18n.t('wired.otherwise', 'Otherwise')}
                onclick={() =>
                    wired.startAdd({ at: 'otherwise', ownerKey: item.key }, 'effect')}
            />
        </div>
    {/if}

    <button
        type="button"
        class="insert"
        aria-label={i18n.t('wired.add.here', 'Add here')}
        onclick={() => insertAfter(item.key)}
    >
        <span class="insert-line"></span>
        <span class="insert-plus">+</span>
        <span class="insert-line"></span>
    </button>
{/each}

<WiredAddSlot label={footLabel} onclick={() => wired.startAdd(end, family)} />

<style>
    .otherwise-slot {
        display: flex;
        margin-left: 10px;
        padding-left: 8px;
        border-left: 3px solid rgb(224 82 62 / 0.4);
    }

    .otherwise-slot :global(.slot) {
        flex: 1 1 auto;
        padding: 3px 6px;
    }

    .insert {
        display: flex;
        height: 10px;
        flex: none;
        align-items: center;
        gap: 4px;
        margin: -3px 0;
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.3);
        cursor: pointer;
        opacity: 0.55;
    }

    .insert:hover {
        color: #ffffff;
        opacity: 1;
    }

    .insert-line {
        height: 1px;
        flex: 1 1 auto;
        background: currentcolor;
    }

    .insert-plus {
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
    }
</style>
