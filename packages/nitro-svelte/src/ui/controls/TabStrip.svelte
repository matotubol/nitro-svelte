<script lang="ts" generics="Id extends string | number">
    import type { Snippet } from 'svelte';
    import {
        skinBindings,
        type SkinVariant,
        skinVariables,
    } from '#base/theme/skins/controls';

    import SkinBackground from '#base/ui/surfaces/SkinBackground.svelte';

    /*
     * The tab row across the top of a window. Shared: the navigator draws its top-level
     * search codes with it and the catalog its root nodes, and both want the same
     * selected-tab geometry (the active tab grows into the content below it).
     */
    type Tab = {
        id: Id;
        label: string;
        icon?: string;
        /** Original bitmap wrapper geometry, independent of button text padding. */
        iconFrame?: { x: number; y: number; width: number; height: number };
    };

    type Props = {
        tabs: Tab[];
        selected: Id | undefined;
        onselect: (id: Id) => void;
        /** labelled for screen readers; every strip on screen needs its own name */
        label: string;
        /** Flash skin ID: default, black, white, or shiny. */
        variant?: SkinVariant<'tabButton'>;
        inset?: number;
        gap?: number;
        itemWidth?: number;
        itemHeight?: number;
        tabLabel?: Snippet<[Tab, boolean]>;
    };

    const {
        tabs,
        selected,
        onselect,
        label,
        variant,
        inset = 4,
        gap = 2,
        itemWidth,
        itemHeight,
        tabLabel,
    }: Props = $props();

    const skinStyle = $derived(
        [
            variant === undefined ? '' : skinVariables('tabButton', variant),
            skinBindings('tabButton'),
        ]
            .filter(Boolean)
            .join(';'),
    );
</script>

<div
    class="flex min-h-(--skin-min-height) items-end"
    style:gap="{gap}px"
    style:padding-inline="{inset}px"
    style={skinStyle}
    role="tablist"
    aria-label={label}
>
    {#each tabs as tab (tab.id)}
        <button
            type="button"
            role="tab"
            class="skin-control flex-1 text-center focus-visible:-outline-offset-2 aria-selected:font-bold"
            style:flex={itemWidth === undefined ? undefined : `0 0 ${itemWidth}px`}
            style:height={itemHeight === undefined ? undefined : `${itemHeight}px`}
            title={tab.label}
            data-skin-selected={tab.id === selected}
            aria-selected={tab.id === selected}
            onclick={() => onselect(tab.id)}
        >
            <SkinBackground />
            {#if tab.icon}
                {#if tab.iconFrame}
                    <span
                        class="pointer-events-none absolute grid place-items-center"
                        style:left="{tab.iconFrame.x}px"
                        style:top="{tab.iconFrame.y}px"
                        style:width="{tab.iconFrame.width}px"
                        style:height="{tab.iconFrame.height}px"
                    >
                        <img src={tab.icon} alt="" class="max-w-none" />
                    </span>
                {:else}
                    <img
                        src={tab.icon}
                        alt=""
                        class="mx-auto [image-rendering:pixelated]"
                    />
                {/if}
                <span class="sr-only">{tab.label}</span>
            {:else if tabLabel}
                {@render tabLabel(tab, tab.id === selected)}
            {:else}
                <span class="block truncate">{tab.label}</span>
            {/if}
        </button>
    {/each}
</div>
