<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { badgeRaritySkin } from '#base/theme/skins/badgeRarity';
    import Tooltip from '#base/ui/overlays/Tooltip.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import BadgeImage from './BadgeImage.svelte';
    import type { LayoutRegion } from '#base/ui/layout/layout';
    import type { BorderVariant } from '#base/theme/skins/surface';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import BadgeRarityTag from './BadgeRarityTag.svelte';

    const {
        code,
        rarity,
        ownerCount,
        size = 42,
        placement = 'left',
        layout,
    }: {
        code: string;
        rarity: number;
        ownerCount: number;
        size?: number;
        placement?: 'left' | 'right';
        layout: {
            width: number;
            style: BorderVariant;
            regions: {
                details_list: LayoutRegion & { variables: { spacing: string } };
                'details_list/name': LayoutRegion &
                    Parameters<typeof layoutLabelProps>[0];
                'details_list/description': Parameters<typeof layoutLabelProps>[0];
                'details_list/owner_count': Parameters<typeof layoutLabelProps>[0];
            };
        };
    } = $props();
    const list = $derived(layout.regions.details_list);
    const nameField = $derived(layout.regions['details_list/name']);
    const id = $props.id();
    const detailsId = 'badge-details-' + id;
    const uncommon = $derived(config.values['badge_rarity.uncommon'] === true);
    const name = $derived(i18n.badgeName(code));
    const description = $derived(i18n.badgeDescription(code));
    const tier = $derived(badgeRaritySkin(rarity, uncommon).name);
    const rarityText = $derived(
        i18n.t('badge.rarity.badge', '%rarity% badge', {
            rarity: i18n.t(
                `badge.rarity.${tier}`,
                tier.charAt(0).toUpperCase() + tier.slice(1),
            ),
        }),
    );
    const owners = $derived(
        ownerCount > 0 && ownerCount < 1000
            ? i18n.t('badge.owner_count', '%count% owners', {
                  count: String(ownerCount),
              })
            : '',
    );
    let glowRevision = $state(0);
    let dismissed = $state(false);
    const replayGlow = () => {
        dismissed = false;
        glowRevision++;
    };
</script>

<Tooltip text={dismissed ? '' : name} {placement} offset={0} chrome={false}>
    {#snippet content()}
        <div style:width={layout.width + 'px'} class="max-w-[calc(100vw-8px)]">
            <Border variant={layout.style}>
                <div
                    class="flex flex-col items-start text-[9px] leading-[13px] text-black"
                    style:padding={list.y +
                        'px ' +
                        (list.width - nameField.x - nameField.width) +
                        'px ' +
                        list.y +
                        'px ' +
                        nameField.x +
                        'px'}
                    style:gap={list.variables.spacing + 'px'}
                >
                    <strong class="badge-name w-full"
                        ><FlashLabel
                            text={name}
                            {...layoutLabelProps(nameField)}
                            onloadfont={loadFlashFont}
                            wrap={13}
                        /></strong
                    >
                    {#if description}<FlashLabel
                            text={description}
                            {...layoutLabelProps(
                                layout.regions['details_list/description'],
                            )}
                            onloadfont={loadFlashFont}
                            class="font-goldfish w-full"
                            wrap={13}
                        />{/if}
                    <BadgeRarityTag {rarity} {uncommon} />
                    {#if owners}<FlashLabel
                            text={owners}
                            {...layoutLabelProps(
                                layout.regions['details_list/owner_count'],
                            )}
                            onloadfont={loadFlashFont}
                            class="font-goldfish w-full text-[#555555]"
                            wrap={13}
                        />{/if}
                </div>
            </Border>
        </div>
    {/snippet}
    <button
        type="button"
        class="grid shrink-0 place-items-center border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-white"
        style:width="{size}px"
        style:height="{size}px"
        aria-label={name}
        aria-describedby={detailsId}
        onpointerenter={replayGlow}
        onfocus={replayGlow}
        onclick={replayGlow}
        onkeydown={event => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                dismissed = true;
            }
        }}
    >
        <BadgeImage {code} {rarity} {size} {glowRevision} title="" glow />
    </button>
    <span id={detailsId} class="sr-only"
        >{[description, rarityText, owners].filter(Boolean).join('. ')}</span
    >
</Tooltip>

<style>
    .badge-name {
        font-family: 'GoldfishBold', sans-serif;
    }
</style>
