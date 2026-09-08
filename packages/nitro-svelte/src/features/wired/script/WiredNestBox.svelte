<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { FAMILY_STYLES } from '../model/wiredFamily';
    import type { WiredShapeItem } from '../model/wiredLayout';
    import { wired } from '../wired.state.svelte';
    import WiredScriptItems from './WiredScriptItems.svelte';

    /*
     * The one nesting device (D-E21, D-E22): a check group's members, or what runs when a
     * node fails. A box is a ruled indent under its owner holding its own run, so the
     * author never draws the edge that puts something inside it.
     */
    type Props = {
        kind: 'members' | 'otherwise';
        owner: WiredShapeItem;
    };

    const { kind, owner }: Props = $props();

    const ownerType = $derived(wired.nodeType(wired.node(owner.key)?.type ?? ''));
    const colour = $derived(
        kind === 'members' ? FAMILY_STYLES.check.colour : '#e0523e',
    );
    const heading = $derived(
        kind === 'members'
            ? i18n.t(ownerType?.titleKey ?? '', ownerType?.title ?? '')
            : i18n.t('wired.otherwise', 'Otherwise'),
    );
</script>

<div class="box" style:border-left-color={colour}>
    <span class="heading" style:color={colour}>{heading}</span>
    {#if kind === 'members'}
        <WiredScriptItems
            items={owner.members}
            end={{ at: 'member', groupKey: owner.key }}
            family="check"
        />
    {:else}
        <WiredScriptItems
            items={owner.otherwise}
            end={{ at: 'otherwise', ownerKey: owner.key }}
            family="effect"
        />
    {/if}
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
