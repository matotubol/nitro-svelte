<script lang="ts">
    import { config } from '#base/core/config.state.svelte';

    import { catalog } from '../catalog.state.svelte';
    import type { CatalogNode } from '../catalogNode';
    import CatalogNavigationItem from './CatalogNavigationItem.svelte';

    /*
     * One row of the page tree, plus its own expanded children — the component recurses
     * into itself, because the tree is arbitrarily deep and the server decides how deep.
     */
    type Props = {
        node: CatalogNode;
    };

    const { node }: Props = $props();

    /** the tab is depth 0, so a row directly under it indents by nothing */
    const indent = $derived((node.depth - 1) * 12);

    const children = $derived(node.children.filter(child => child.visible));
    const isOpen = $derived(catalog.isOpen(node));
    const isActive = $derived(catalog.isActive(node));

    const iconUrl = $derived.by(() => {
        const template = config.getString('catalog.icons.url');

        return template ? template.replace('%name%', String(node.iconId)) : undefined;
    });
</script>

<button
    type="button"
    class="item"
    class:active={isActive}
    style:padding-left="{4 + indent}px"
    aria-current={isActive ? 'page' : undefined}
    aria-expanded={children.length ? isOpen : undefined}
    onclick={() => catalog.activate(node)}
>
    {#if iconUrl}
        <img class="icon" src={iconUrl} alt="" />
    {/if}
    <span class="label">{node.title}</span>
    {#if children.length}
        <span
            class="habbo-icon disclosure"
            class:icon-tri-arrow-down={isOpen}
            class:icon-tri-arrow-right={!isOpen}
        ></span>
    {/if}
</button>

{#if isOpen}
    {#each children as child (child.key)}
        <CatalogNavigationItem node={child} />
    {/each}
{/if}

<style>
    .item {
        display: flex;
        height: 21px;
        flex: 0 0 auto;
        align-items: center;
        gap: 4px;
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.65);
        font-size: 11px;
        text-align: left;
        cursor: pointer;
    }

    .item:hover {
        background: rgb(255 255 255 / 0.1);
        color: #ffffff;
    }

    .item.active {
        background: rgb(255 255 255 / 0.16);
        color: #ffffff;
        font-weight: 700;
    }

    .icon {
        flex: 0 0 auto;
        image-rendering: pixelated;
    }

    .label {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .disclosure {
        flex: 0 0 auto;
        opacity: 0.7;
    }
</style>
