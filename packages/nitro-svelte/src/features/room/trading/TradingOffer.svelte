<script lang="ts">
    import { FurnitureSpecialType, TradingLimits } from '@nitrodevco/nitro-api';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';
    import ItemTile from '#base/ui/surfaces/ItemTile.svelte';
    import ItemTooltip from '#base/ui/overlays/ItemTooltip.svelte';
    import { trading } from './trading.state.svelte';
    import { tradeGroups } from './tradingModel';
    import type { TradeFurniture, TradeOffer, TradeParticipant } from './tradingModel';
    import TradingItemPreview from './TradingItemPreview.svelte';
    import { tradingLayout } from './layouts/tradingLayout';

    const {
        participant,
        offer,
        accepted,
        own = false,
    }: {
        participant: TradeParticipant;
        offer: TradeOffer;
        accepted: boolean;
        own?: boolean;
    } = $props();
    const groups = $derived(tradeGroups(offer.items));
    const name = (item: TradeFurniture) => {
        const base = i18n.t(
            `${item.isWallItem ? 'wallitem' : 'roomitem'}.name.${item.spriteId}`,
            `Furniture ${item.spriteId}`,
        );
        if (item.category === FurnitureSpecialType.Poster)
            return i18n.t(`poster_${item.stuffData.getLegacyString()}_name`, base);
        if (
            item.category === FurnitureSpecialType.EcotronBox &&
            item.creationYear &&
            item.creationMonth &&
            item.creationDay
        )
            return `${base} ${new Date(item.creationYear, item.creationMonth - 1, item.creationDay).toLocaleDateString()}`;
        return base;
    };
    const icon = (item: TradeFurniture) =>
        furnitureIconUrl(
            item.type,
            item.spriteId,
            item.stuffData.getLegacyString(),
            item.isWallItem
                ? furniData.getWallItem(item.spriteId)
                : furniData.getFloorItem(item.spriteId),
        );
</script>

<div
    class="relative text-[12px]"
    style:width="{tradingLayout.regions.offers_0.width}px"
    style:height="{tradingLayout.regions.offers_0.height}px"
>
    <div
        class="absolute top-[2px] w-full truncate text-center leading-4"
        title={participant.name}
    >
        <strong
            >{own ? i18n.t('inventory.trading.you', 'You') : participant.name}</strong
        >
        {i18n.t(
            own ? 'inventory.trading.areoffering' : 'inventory.trading.isoffering',
            own ? 'are offering' : 'is offering',
        )}
    </div>
    {#if participant.canTrade}
        <div
            class="absolute top-[22px] left-[32px] grid size-[136px] grid-cols-[repeat(3,40px)] grid-rows-[repeat(3,40px)] gap-1 p-1"
        >
            {#each Array.from({ length: TradingLimits.MaxGroups }, (_, index) => index) as index (index)}
                {@const group = groups.at(index) ?? []}
                {@const item = group.at(-1)}
                {@const label = item ? name(item) : ''}
                {@const url = item ? icon(item) : undefined}
                <ItemTooltip text={label}>
                    {#snippet content()}
                        {#if item}<TradingItemPreview {item} icon={url} />{/if}
                    {/snippet}
                    <button
                        type="button"
                        class="relative size-10 p-0 focus-visible:outline-2"
                        disabled={!item}
                        aria-disabled={!own || !trading.canEdit}
                        aria-label={item
                            ? `${own ? i18n.t('inventory.trading.remove', 'Remove') + ': ' : ''}${label} (${group.length})`
                            : i18n.t('inventory.trading.empty_slot', 'Empty slot')}
                        onclick={() =>
                            own &&
                            trading.canEdit &&
                            item &&
                            trading.remove(item.itemId)}
                    >
                        <ItemTile
                            size={40}
                            iconUrl={url}
                            count={group.length}
                            filled={!!item}
                            fallback={item ? String(item.spriteId) : ''}
                        />
                    </button>
                </ItemTooltip>
            {/each}
        </div>
    {:else}
        <p
            class="absolute top-[22px] grid h-[136px] w-full place-items-center px-4 text-center"
        >
            {i18n.t(
                own
                    ? 'inventory.trading.warning.own_account_disabled'
                    : 'inventory.trading.warning.others_account_disabled',
                'This account cannot trade.',
            )}
        </p>
    {/if}
    <img
        class="absolute max-w-none"
        style:left="{45 + Math.floor((32 - (accepted ? 16 : 22)) / 2)}px"
        style:top="{164 + Math.floor((34 - (accepted ? 20 : 23)) / 2)}px"
        src="/assets/flash/inventory/trading/{accepted ? 'locked' : 'unlocked'}.png"
        alt={i18n.t(
            accepted ? 'inventory.trading.locked' : 'inventory.trading.unlocked',
            accepted ? 'Locked' : 'Unlocked',
        )}
        width={accepted ? 16 : 22}
        height={accepted ? 20 : 23}
    />
    <div class="absolute top-[162px] left-[80px] leading-[18px] whitespace-nowrap">
        <div>
            {i18n.t(
                'inventory.trading.info.itemcount',
                `%value% ${offer.itemCount === 1 ? 'item' : 'items'}`,
                { value: String(offer.itemCount) },
            )}
        </div>
        <div>
            {i18n.t('inventory.trading.info.creditvalue', '%value% credits', {
                value: String(offer.credits),
            })}
        </div>
    </div>
</div>
