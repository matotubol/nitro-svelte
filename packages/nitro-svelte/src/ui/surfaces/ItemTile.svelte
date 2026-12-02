<script lang="ts">
    import type { Snippet } from 'svelte';
    import { ITEM_TILE } from '#base/theme/skins/itemTile';
    import Border from './Border.svelte';
    import ItemCounter from './ItemCounter.svelte';

    const {
        size = 42,
        iconUrl,
        count = 0,
        filled = true,
        clipContent = true,
        selected = false,
        tint = ITEM_TILE.tint,
        fallback = '',
        children,
        countLabel,
    }: {
        size?: 40 | 42;
        iconUrl?: string;
        count?: number;
        filled?: boolean;
        clipContent?: boolean;
        selected?: boolean;
        tint?: string;
        fallback?: string;
        children?: Snippet;
        countLabel?: Snippet<[number]>;
    } = $props();
    const inset = $derived((size - ITEM_TILE.imageSize) / 2);
</script>

<span class="relative block" style:width="{size}px" style:height="{size}px">
    <span class="absolute size-10" style:top="{inset}px" style:left="{inset}px">
        <Border
            variant={filled ? 5 : 102}
            tint={filled ? tint : undefined}
            class={'grid size-10 place-items-center' +
                (clipContent ? ' overflow-hidden' : '')}
        >
            {#if filled}
                {#if children}{@render children()}{:else if iconUrl}<img
                        src={iconUrl}
                        alt=""
                        class="pixel-art max-h-none max-w-none"
                    />
                {:else if fallback}<span class="text-[9px]">{fallback}</span>{/if}
            {/if}
        </Border>
    </span>
    <ItemCounter {count} label={countLabel} />
    {#if selected}
        <img
            src={ITEM_TILE.selectionImage}
            alt=""
            width={ITEM_TILE.inventorySize}
            height={ITEM_TILE.inventorySize}
            class="pixel-art pointer-events-none absolute max-w-none"
            style:top="{(size - ITEM_TILE.inventorySize) / 2}px"
            style:left="{(size - ITEM_TILE.inventorySize) / 2}px"
        />
    {/if}
</span>
