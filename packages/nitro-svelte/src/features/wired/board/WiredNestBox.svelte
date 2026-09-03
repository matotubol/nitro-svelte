<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { FAMILY_STYLES } from '../model/wiredFamily';
    import type { WiredShapeItem } from '../model/wiredLayout';
    import { wired } from '../wired.state.svelte';
    import WiredAddSlot from './WiredAddSlot.svelte';
    import WiredShapeItems from './WiredShapeItems.svelte';

    /*
     * The one nesting device (D-E21, D-E22): a check group's members, or what runs when a
     * node fails. A box is a ruled indent under its owner with its own add slot, so the
     * author never draws the edge that puts something inside it.
     */
    type Props = {
        kind: 'members' | 'otherwise';
        owner: WiredShapeItem;
    };

    const { kind, owner }: Props = $props();

    const colour = $derived(kind === 'members' ? FAMILY_STYLES.check.colour : '#e0523e');
    const heading = $derived(
        kind === 'members'
            ? i18n.t(wired.nodeType(wired.node(owner.key)?.type ?? '')?.titleKey ?? '', wired.nodeType(wired.node(owner.key)?.type ?? '')?.title ?? '')
            : i18n.t('wired.otherwise', 'Otherwise'),
    );
    const items = $derived(kind === 'members' ? owner.members : owner.otherwise);

    const add = () =>
        kind === 'members'
            ? wired.startAdd({ at: 'member', groupKey: owner.key }, 'check')
            : wired.startAdd({ at: 'otherwise', ownerKey: owner.key }, 'effect');
</script>

<div class="box" style:border-left-color={colour}>
    <span class="heading" style:color={colour}>{heading}</span>
    <WiredShapeItems {items} />
    <WiredAddSlot
        label={kind === 'members' ? i18n.t('wired.add.check', 'Add a check') : i18n.t('wired.add.effect', 'Add an effect')}
        onclick={add}
    />
</div>

<style>
    .box {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-left: 10px;
        padding: 4px 0 4px 8px;
        border-left: 3px solid;
    }

    .heading {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
    }
</style>
