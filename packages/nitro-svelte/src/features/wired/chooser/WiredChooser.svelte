<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import ModalDialog from '#base/ui/ModalDialog.svelte';

    import type { WiredFamily } from '../model/wiredFamily';
    import { FAMILY_STYLES, familyOfCategory } from '../model/wiredFamily';
    import type { WiredPlacement } from '../model/wiredGraph';
    import type { WiredNodeType } from '../model/wiredVocabulary';
    import { wired } from '../wired.state.svelte';

    /*
     * The catalog, only while something is being added (D-E7): a search box, the five
     * family tabs, and a plain list of what can land where the "+" was pressed. Enter
     * places the first match; Escape closes; nothing here takes screen space otherwise.
     */
    type Props = {
        placement: WiredPlacement;
        family: WiredFamily;
    };

    const { placement, family }: Props = $props();

    const FAMILIES: readonly WiredFamily[] = ['trigger', 'check', 'selection', 'effect', 'flow'];

    // initial-value capture is intentional: the "+" chose the family, the tabs own it after
    // svelte-ignore state_referenced_locally
    let tab = $state<WiredFamily>(family);
    let query = $state('');
    let searchField = $state<HTMLInputElement>();

    // a "+" inside a box can only take what that box holds
    const locked = $derived(placement.at === 'member' || placement.at === 'trigger');

    const rows = $derived.by((): WiredNodeType[] => {
        const nodes = wired.vocabulary?.nodes ?? [];
        const needle = query.trim().toLowerCase();
        const wanted = locked ? family : tab;

        return nodes
            .filter(node => (needle ? true : familyOfCategory(node.category) === wanted))
            .filter(node => allowed(node))
            .filter(
                node =>
                    !needle ||
                    i18n.t(node.titleKey, node.title).toLowerCase().includes(needle) ||
                    (node.description ?? '').toLowerCase().includes(needle),
            )
            .sort((left, right) => i18n.t(left.titleKey, left.title).localeCompare(i18n.t(right.titleKey, right.title)));
    });

    /** What the placement can legally take: a trigger slot takes triggers, a box its family. */
    const allowed = (node: WiredNodeType): boolean => {
        switch (placement.at) {
            case 'trigger':
                return node.kind === 'Trigger';
            case 'member':
                return node.kind === 'Condition';
            case 'otherwise':
                return node.kind !== 'Trigger';
            default:
                return node.kind !== 'Trigger';
        }
    };

    const where = $derived(i18n.t(FAMILY_STYLES[family].labelKey, FAMILY_STYLES[family].label));

    $effect(() => {
        searchField?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' || rows.length === 0) return;

        event.preventDefault();
        wired.choose(rows[0]);
    };
</script>

<ModalDialog
    title={i18n.t('wired.chooser.title', 'Add to %where%', { where })}
    width={400}
    accent={FAMILY_STYLES[family].colour}
    onclose={() => wired.closeDialog()}
>
    <div class="chooser">
        <input
            bind:this={searchField}
            bind:value={query}
            type="search"
            class="nitro-field"
            placeholder={i18n.t('wired.chooser.search', 'Search')}
            onkeydown={onKeyDown}
        />

        {#if !locked && !query}
            <div class="tabs" role="tablist">
                {#each FAMILIES as candidate (candidate)}
                    {@const style = FAMILY_STYLES[candidate]}
                    <button
                        type="button"
                        role="tab"
                        class="tab"
                        class:selected={candidate === tab}
                        aria-selected={candidate === tab}
                        style:--family={style.colour}
                        onclick={() => (tab = candidate)}
                    >
                        <span class="glyph" style:background={style.colour}>{style.glyph}</span>
                        {i18n.t(style.labelKey, style.label)}
                    </button>
                {/each}
            </div>
        {/if}

        <ul class="rows">
            {#each rows as node (node.type)}
                {@const style = FAMILY_STYLES[familyOfCategory(node.category)]}
                <li>
                    <button type="button" class="row" onclick={() => wired.choose(node)}>
                        <span class="glyph" style:background={style.colour}>{style.glyph}</span>
                        <span class="row-text">
                            <span class="row-title">{i18n.t(node.titleKey, node.title)}</span>
                            {#if node.description}
                                <span class="row-description">{i18n.t(node.descriptionKey ?? '', node.description)}</span>
                            {/if}
                        </span>
                    </button>
                </li>
            {:else}
                <li class="none">{i18n.t('wired.chooser.none', 'Nothing matches')}</li>
            {/each}
        </ul>
    </div>
</ModalDialog>

<style>
    .chooser {
        display: flex;
        height: 320px;
        flex-direction: column;
        gap: 6px;
    }

    .tabs {
        display: flex;
        gap: 2px;
    }

    .tab {
        display: flex;
        flex: 1 1 0;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 4px 2px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.25);
        color: rgb(255 255 255 / 0.6);
        font-size: 10px;
        cursor: pointer;
    }

    .tab.selected {
        background: rgb(255 255 255 / 0.1);
        color: #ffffff;
        font-weight: 700;
    }

    .glyph {
        display: inline-flex;
        width: 14px;
        height: 14px;
        flex: none;
        align-items: center;
        justify-content: center;
        border-radius: 2px;
        color: rgb(0 0 0 / 0.7);
        font-size: 10px;
        font-weight: 700;
    }

    .rows {
        min-height: 0;
        flex: 1 1 auto;
        margin: 0;
        padding: 0;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
        list-style: none;
        overflow-y: auto;
    }

    .row {
        display: flex;
        width: 100%;
        align-items: center;
        gap: 8px;
        padding: 5px 8px;
        border: 0;
        border-bottom: 1px solid rgb(0 0 0 / 0.25);
        background: transparent;
        color: #ffffff;
        text-align: left;
        cursor: pointer;
    }

    .row:hover {
        background: rgb(255 255 255 / 0.08);
    }

    .row-text {
        display: flex;
        min-width: 0;
        flex-direction: column;
    }

    .row-title {
        font-weight: 700;
    }

    .row-description {
        overflow: hidden;
        color: rgb(255 255 255 / 0.55);
        font-size: 10px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .none {
        padding: 12px;
        color: rgb(255 255 255 / 0.5);
        text-align: center;
    }
</style>
