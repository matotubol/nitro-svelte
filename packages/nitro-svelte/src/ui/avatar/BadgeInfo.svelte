<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { badgeRaritySkin } from '#base/theme/skins/badgeRarity';
    import Tooltip from '#base/ui/overlays/Tooltip.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import BadgeImage from './BadgeImage.svelte';
    import BadgeRarityTag from './BadgeRarityTag.svelte';

    const {
        code,
        rarity,
        ownerCount,
        size = 42,
    }: { code: string; rarity: number; ownerCount: number; size?: number } = $props();
    const id = $props.id();
    const detailsId = 'badge-details-' + id;
    const uncommon = $derived(config.values['badge_rarity.uncommon'] === true);
    const name = $derived(i18n.t(`badge_name_${code}`, code));
    const description = $derived(i18n.t(`badge_desc_${code}`, ''));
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

<Tooltip text={dismissed ? '' : name} placement="left" offset={0} chrome={false}>
    {#snippet content()}
        <!-- badge_details.xml: style 0, 263px wide, 6px vertical padding and 3px spacing. -->
        <Border
            variant={0}
            class="flex w-[263px] max-w-[calc(100vw-8px)] flex-col items-start gap-[3px] py-[6px] pr-[5px] pl-[8px] text-[9px] leading-[13px] text-black"
        >
            <strong class="badge-name w-full"
                ><FlashLabel
                    text={name}
                    textStyle="bold_advanced"
                    onloadfont={loadFlashFont}
                    wrap={13}
                /></strong
            >
            {#if description}<FlashLabel
                    text={description}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    class="font-goldfish w-full"
                    wrap={13}
                />{/if}
            <BadgeRarityTag {rarity} {uncommon} />
            {#if owners}<FlashLabel
                    text={owners}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    class="font-goldfish w-full text-[#555555]"
                    wrap={13}
                    color={0x555555}
                />{/if}
        </Border>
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
