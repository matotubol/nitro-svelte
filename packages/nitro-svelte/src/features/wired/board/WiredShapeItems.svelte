<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredShapeItem } from '../model/wiredLayout';
    import { branchPort } from '../model/wiredLayout';
    import { wired } from '../wired.state.svelte';
    import WiredAddSlot from './WiredAddSlot.svelte';
    import WiredNestBox from './WiredNestBox.svelte';
    import WiredNodeTile from './WiredNodeTile.svelte';

    /*
     * A run of chain items: each is a tile, and a tile with members or an otherwise chain
     * is followed by the box that holds them. Recursive, because a box holds runs too. A
     * check group draws its box even while empty, so it has somewhere to take a member; a
     * node with a fail port offers its otherwise as one small slot until something is in it.
     */
    type Props = { items: readonly WiredShapeItem[] };

    const { items }: Props = $props();

    const isGroup = (key: string): boolean =>
        wired.nodeType(wired.node(key)?.type ?? '')?.fields.some(field => field.kind === 'NodeList') ?? false;

    const hasBranch = (key: string): boolean => {
        const node = wired.node(key);

        return node !== undefined && branchPort(wired.typeInfo(node.type).ports) !== undefined;
    };
</script>

{#each items as item (item.key)}
    <WiredNodeTile nodeKey={item.key} />

    {#if item.members.length > 0 || isGroup(item.key)}
        <WiredNestBox kind="members" owner={item} />
    {/if}

    {#if item.otherwise.length > 0}
        <WiredNestBox kind="otherwise" owner={item} />
    {:else if hasBranch(item.key)}
        <div class="otherwise-slot">
            <WiredAddSlot
                label={i18n.t('wired.otherwise', 'Otherwise')}
                onclick={() => wired.startAdd({ at: 'otherwise', ownerKey: item.key }, 'effect')}
            />
        </div>
    {/if}
{/each}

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
</style>
