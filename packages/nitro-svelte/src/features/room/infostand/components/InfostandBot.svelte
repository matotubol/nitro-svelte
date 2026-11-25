<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { RoomObjectUserType } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';

    import type { RoomUnit } from '../../roomUnits.state.svelte';
    import InfostandAvatar from './InfostandAvatar.svelte';
    import InfostandDivider from './InfostandDivider.svelte';
    import InfostandPanel from './InfostandPanel.svelte';

    const { unit, onclose }: { unit: RoomUnit; onclose: () => void } = $props();
    const rentable = $derived(unit.userType === RoomObjectUserType.RentableBot);
</script>

<InfostandPanel title={unit.name} kind="bot" {onclose}>
    <div class="flex flex-col gap-[3px]">
        <InfostandDivider />
        <div class="flex h-[132px] gap-[5px]">
            <InfostandAvatar {unit} backstage={rentable} />
            <div class={rentable ? 'mt-[21px] ml-7' : 'mt-px'}>
                <BadgeImage code="BOT" size={42} />
            </div>
        </div>
        {#if !rentable && unit.motto}
            <InfostandDivider />
            <Border
                variant={0}
                tint="#666666"
                class="min-h-[26px] px-[5px] pt-[6px] pb-[4px] break-words"
            >
                <FlashLabel
                    text={unit.motto}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    wrap={13}
                />
            </Border>
        {/if}
        {#if unit.carryItem}
            <InfostandDivider />
            <p>
                <FlashLabel
                    text={i18n.t('infostand.text.handitem', 'Carrying: %item%', {
                        item: i18n.t(
                            `handitem${unit.carryItem}`,
                            String(unit.carryItem),
                        ),
                    })}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    wrap={13}
                />
            </p>
        {/if}
        {#if rentable && unit.motto}<p>
                <FlashLabel
                    text={unit.motto}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    wrap={13}
                />
            </p>{/if}
        {#if rentable && unit.ownerName}
            <p>
                <FlashLabel
                    text={i18n.t('infostand.text.botowner', 'Owner: %name%', {
                        name: unit.ownerName,
                    })}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    wrap={13}
                />
            </p>
        {/if}
    </div>
</InfostandPanel>
