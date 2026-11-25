<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { badgeRaritySkin } from '#base/theme/skins/badgeRarity';
    import Border from '#base/ui/surfaces/Border.svelte';
    const { rarity, uncommon = false }: { rarity: number; uncommon?: boolean } =
        $props();
    const skin = $derived(badgeRaritySkin(rarity, uncommon));
    const name = $derived(
        i18n.t(
            `badge.rarity.${skin.name}`,
            skin.name.charAt(0).toUpperCase() + skin.name.slice(1),
        ),
    );
</script>

<Border
    variant={2}
    tint={skin.color}
    class="inline-flex h-[17px] shrink-0 items-center px-[5px]"
>
    <span
        class="badge-rarity-label text-[9px] leading-[13px] whitespace-nowrap text-white"
    >
        <FlashLabel
            text={i18n.t('badge.rarity.badge', '%rarity% badge', { rarity: name })}
            textStyle="bold_advanced"
            onloadfont={loadFlashFont}
            color={0xffffff}
            shadow
        />
    </span>
</Border>

<style>
    .badge-rarity-label {
        font-family: 'GoldfishBold', sans-serif;
        text-shadow: 1px 1px 0 #0008;
    }
</style>
