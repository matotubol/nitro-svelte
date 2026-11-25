<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';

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

    const children = $derived(node.children.filter(child => child.visible));
    let hovered = $state(false);
    const isOpen = $derived(catalog.isOpen(node));
    const isActive = $derived(catalog.isActive(node));

    const iconUrl = $derived.by(() => {
        const template = config.getString('catalog.icons.url');

        return template ? template.replace('%name%', String(node.iconId)) : undefined;
    });
</script>

<button
    type="button"
    class="group relative block h-[21px] w-full shrink-0 cursor-pointer border-0 bg-transparent p-0 text-left text-[11px] font-bold focus-visible:outline-2 focus-visible:-outline-offset-2"
    aria-current={isActive ? 'page' : undefined}
    aria-expanded={children.length ? isOpen : undefined}
    onpointerenter={() => (hovered = true)}
    onpointerleave={() => (hovered = false)}
    onclick={() => catalog.activate(node)}
>
    <span
        class={[
            'absolute top-0 right-0 left-px bg-[#82d1ed] group-hover:block',
            isActive ? 'block' : 'hidden',
        ]}
        style:height={node.depth === 1 ? '20px' : '19px'}
    >
        <span
            class="absolute top-0.5 right-0 left-0 bg-[#63c5e9]"
            style:height={node.depth === 1 ? '16px' : '15px'}
        ></span>
    </span>
    <span
        class="absolute grid size-5 place-items-center overflow-hidden"
        style:left="{node.depth === 1 ? 0 : 15}px"
        style:top="{node.depth === 1 ? 1 : 0}px"
    >
        {#if iconUrl}<img class="pixel-art max-w-none" src={iconUrl} alt="" />{/if}
    </span>
    <span
        class={[
            'absolute right-[18px] h-[17px] truncate leading-[17px] group-hover:text-white',
            isActive
                ? 'text-white'
                : node.depth === 1
                  ? 'text-[#666]'
                  : 'text-[#52819a] italic',
        ]}
        style:left="{node.depth === 1 ? 26 : 42}px"
        style:top="{node.depth === 1 ? 2 : 1}px"
        ><CatalogText
            text={node.title}
            textStyle={node.depth === 1 ? 'u_bold' : 'u_bold_italic'}
            color={isActive || hovered
                ? '#ffffff'
                : node.depth === 1
                  ? '#666666'
                  : '#52819a'}
            truncate
        /></span
    >
    {#if children.length}
        <span class="absolute top-[6px] left-[145px] size-[15px]">
            <span
                class="habbo-icon pixel-art absolute top-0 left-0 brightness-[0.6]"
                aria-hidden="true"
                class:icon-tri-arrow-down={isOpen}
                class:icon-tri-arrow-right={!isOpen}
            ></span>
        </span>
    {/if}
</button>
{#if isOpen && children.length}
    {#each children as child (child.key)}
        <CatalogNavigationItem node={child} />
    {/each}
{/if}
