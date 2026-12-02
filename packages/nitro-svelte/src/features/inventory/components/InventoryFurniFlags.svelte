<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import FlashTooltip from '#base/ui/overlays/FlashTooltip.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { inventoryLayout as layout } from '../layouts/inventoryLayout';
    import type { InventoryGroup } from '../inventoryGroup';
    const { group }: { group: InventoryGroup } = $props();
    const r = layout.regions;
    const flags = $derived([
        {
            region: r.tradeable_info_region,
            icon: r.tradeable_icon,
            number: r.tradeable_number,
            count: group.items.filter(i => i.isTradeable).length,
            asset: 'trade',
            allowed: 'tradeable_amount',
            denied: 'not_tradeable',
        },
        {
            region: r.recyclable_info_region,
            icon: r.recyclable_icon,
            number: r.recyclable_number,
            count: group.items.filter(i => i.isRecyclable).length,
            asset: 'recycle',
            allowed: 'recyclable_amount',
            denied: 'not_recyclable',
        },
    ]);
</script>

<div style={regionStyle(r.preview_container, r.icons_element_list)}>
    {#each flags as f (f.asset)}
        <span style={regionStyle(r.icons_element_list, f.region)}>
            <FlashTooltip
                text={i18n.t(
                    'inventory.furni.preview.' + (f.count ? f.allowed : f.denied),
                )}
            >
                <span
                    class="relative block"
                    style:width={f.region.width + 'px'}
                    style:height={f.region.height + 'px'}
                >
                    <span
                        class="grid place-content-center overflow-hidden"
                        style={regionStyle(f.region, f.icon)}
                    >
                        <img
                            src={'/assets/flash/inventory/inventory_furni_' +
                                (f.count ? '' : 'no_') +
                                f.asset +
                                '_icon.png'}
                            alt=""
                            class="pixel-art max-w-none"
                        />
                    </span>
                    {#if f.count}
                        <span
                            class="absolute"
                            style:left={f.number.x + 'px'}
                            style:top={f.number.y + 'px'}
                            style:filter="drop-shadow(0 0 1px white)"
                        >
                            <FlashLabel
                                text={String(f.count)}
                                textStyle="u_regular"
                                inline
                                autoSizeField
                                topAligned
                                onloadfont={loadFlashFont}
                            />
                        </span>
                    {/if}
                </span>
            </FlashTooltip>
        </span>
    {/each}
</div>
