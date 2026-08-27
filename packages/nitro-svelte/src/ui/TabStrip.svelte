<script lang="ts" generics="Id extends string | number">
    /*
     * The tab row across the top of a window. Shared: the navigator draws its top-level
     * search codes with it and the catalog its root nodes, and both want the same
     * selected-tab geometry (the active tab grows into the content below it).
     */
    type Tab = {
        id: Id;
        label: string;
    };

    type Props = {
        tabs: Tab[];
        selected: Id | undefined;
        onselect: (id: Id) => void;
        /** labelled for screen readers; every strip on screen needs its own name */
        label: string;
    };

    const { tabs, selected, onselect, label }: Props = $props();
</script>

<div class="tab-strip" role="tablist" aria-label={label}>
    {#each tabs as tab (tab.id)}
        <button
            type="button"
            role="tab"
            class="tab"
            class:selected={tab.id === selected}
            aria-selected={tab.id === selected}
            onclick={() => onselect(tab.id)}
        >
            {tab.label}
        </button>
    {/each}
</div>

<style>
    .tab-strip {
        display: flex;
        align-items: flex-end;
        gap: 2px;
        min-height: 22px;
        padding: 0 4px;
    }

    .tab {
        flex: 1 1 0;
        min-width: 0;
        padding: 3px 6px 4px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-bottom: 0;
        border-radius: 4px 4px 0 0;
        background: rgb(0 0 0 / 0.25);
        color: rgb(255 255 255 / 0.6);
        font-size: 11px;
        line-height: 1;
        text-align: center;
        text-overflow: ellipsis;
        white-space: nowrap;
        overflow: hidden;
        cursor: pointer;
    }

    .tab:hover {
        color: rgb(255 255 255 / 0.85);
    }

    /* the selected tab joins the surface below: 1px taller, no seam under it */
    .tab.selected {
        margin-bottom: -1px;
        padding-bottom: 5px;
        background: rgb(255 255 255 / 0.1);
        color: #ffffff;
        font-weight: 700;
    }

    .tab:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: -2px;
    }
</style>
