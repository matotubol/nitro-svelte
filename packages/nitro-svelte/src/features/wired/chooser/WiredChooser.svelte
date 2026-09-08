<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import type { WiredFamily } from '../model/wiredFamily';
    import {
        categoryKey,
        FAMILIES,
        FAMILY_STYLES,
        familyOfKind,
    } from '../model/wiredFamily';
    import type { WiredNodeCategory, WiredNodeType } from '../model/wiredVocabulary';
    import { categoriesOf } from '../model/wiredVocabulary';
    import type { WiredDialog } from '../wired.state.svelte';
    import { wired } from '../wired.state.svelte';

    /*
     * The catalog, only while something is being added (D-E7): a search box, the family
     * tabs, and inside a tab the types under the category headings the server gives them
     * (D-E42) — a first-time author finds "Push furniture" under Effects › Furniture
     * without knowing its name. A "+" that can only take one family (a trigger slot, a
     * group) shows that family alone. Enter places the first match; the panel is a window,
     * so it stays until it answers or is closed.
     */
    type Props = {
        dialog: Extract<WiredDialog, { kind: 'chooser' }>;
        x: number;
        y: number;
    };

    const { dialog, x, y }: Props = $props();

    // initial-value capture is intentional: the "+" chose the family, the tabs own it after
    // svelte-ignore state_referenced_locally
    let tab = $state<WiredFamily>(dialog.family);
    let query = $state('');
    let searchField = $state<HTMLInputElement>();

    // a "+" that takes one family only shows that family
    const locked = $derived(
        dialog.placement.at === 'member' || dialog.placement.at === 'trigger',
    );
    const tabs = $derived(FAMILIES.filter(family => family !== 'trigger'));

    const byTitle = (left: WiredNodeType, right: WiredNodeType): number =>
        i18n
            .t(left.titleKey, left.title)
            .localeCompare(i18n.t(right.titleKey, right.title));

    const rows = $derived.by((): WiredNodeType[] => {
        const nodes = wired.vocabulary?.nodes ?? [];
        const needle = query.trim().toLowerCase();
        const wanted = locked ? dialog.family : tab;

        return nodes
            .filter(node => (needle ? true : familyOfKind(node.kind) === wanted))
            .filter(node => allowed(node))
            .filter(
                node =>
                    !needle ||
                    i18n.t(node.titleKey, node.title).toLowerCase().includes(needle) ||
                    (node.description ?? '').toLowerCase().includes(needle),
            )
            .sort(byTitle);
    });

    /** The tab's rows under their categories, in the chooser's order; a search is one flat list. */
    const groups = $derived.by(
        (): { category: WiredNodeCategory | undefined; rows: WiredNodeType[] }[] => {
            if (query.trim()) return [{ category: undefined, rows }];

            return categoriesOf(rows).map(category => ({
                category,
                rows: rows.filter(node => node.category === category),
            }));
        },
    );

    /** What the placement can legally take: a trigger slot takes triggers, a group its checks, the script anything else. */
    const allowed = (node: WiredNodeType): boolean => {
        switch (dialog.placement.at) {
            case 'trigger':
                return node.kind === 'Trigger';
            case 'member':
                return node.kind === 'Condition';
            default:
                return node.kind !== 'Trigger';
        }
    };

    const title = $derived.by(() => {
        switch (dialog.placement.at) {
            case 'trigger':
                return i18n.t(
                    FAMILY_STYLES.trigger.addKey,
                    FAMILY_STYLES.trigger.addLabel,
                );
            case 'member':
                return i18n.t(FAMILY_STYLES.check.addKey, FAMILY_STYLES.check.addLabel);
            case 'before':
                return i18n.t(
                    FAMILY_STYLES.selection.addKey,
                    FAMILY_STYLES.selection.addLabel,
                );
            default:
                return i18n.t('wired.add.step', 'Add a step');
        }
    });

    $effect(() => {
        searchField?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            wired.closeDialog(dialog.instance);

            return;
        }

        if (event.key !== 'Enter' || rows.length === 0) return;

        event.preventDefault();
        wired.choose(rows[0]);
    };
</script>

<FloatingPanel
    id="wired"
    instance={dialog.instance}
    {title}
    initialX={x}
    initialY={y}
    width={400}
    accent={FAMILY_STYLES[locked ? dialog.family : tab].colour}
    onclose={() => wired.closeDialog(dialog.instance)}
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
                {#each tabs as candidate (candidate)}
                    {@const style = FAMILY_STYLES[candidate]}
                    <button
                        type="button"
                        role="tab"
                        class="tab"
                        class:selected={candidate === tab}
                        aria-selected={candidate === tab}
                        onclick={() => (tab = candidate)}
                    >
                        <span class="glyph" style:background={style.colour}
                            >{style.glyph}</span
                        >
                        {i18n.t(style.labelKey, style.label)}
                    </button>
                {/each}
            </div>
        {/if}

        <ul class="rows">
            {#each groups as group (group.category ?? '')}
                {#if group.category !== undefined}
                    <li class="heading">
                        {i18n.t(categoryKey(group.category), group.category)}
                    </li>
                {/if}
                {#each group.rows as node (node.type)}
                    {@const style = FAMILY_STYLES[familyOfKind(node.kind)]}
                    <li>
                        <button
                            type="button"
                            class="row"
                            onclick={() => wired.choose(node)}
                        >
                            <span class="glyph" style:background={style.colour}
                                >{style.glyph}</span
                            >
                            <span class="row-text">
                                <span class="row-title"
                                    >{i18n.t(node.titleKey, node.title)}</span
                                >
                                {#if node.description}
                                    <span class="row-description"
                                        >{i18n.t(
                                            node.descriptionKey ?? '',
                                            node.description,
                                        )}</span
                                    >
                                {/if}
                            </span>
                        </button>
                    </li>
                {/each}
            {:else}
                <li class="none">{i18n.t('wired.chooser.none', 'Nothing matches')}</li>
            {/each}
        </ul>
    </div>
</FloatingPanel>

<style>
    .chooser {
        display: flex;
        height: 320px;
        flex-direction: column;
        gap: 6px;
        font-size: 11px;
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

    .heading {
        position: sticky;
        top: 0;
        padding: 3px 8px;
        background: rgb(30 30 30 / 0.97);
        color: rgb(255 255 255 / 0.55);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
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
