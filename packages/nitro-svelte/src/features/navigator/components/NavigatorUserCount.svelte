<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { NAVIGATOR_SKIN } from '../navigatorSkin';
    import { navigatorUserCountColor } from '../navigatorRoom';

    /*
     * `room_info_usercount_border` — a pill carrying the head icon and the count, tinted
     * by how full the room is.
     */
    type Props = {
        population: number;
        playersMax: number;
    };

    const { population, playersMax }: Props = $props();

    const color = $derived(navigatorUserCountColor(population, playersMax));
</script>

<Border
    variant={3}
    tint={color}
    class="inline-flex h-[18px] min-w-10 shrink-0 items-center gap-px px-[3px] leading-[17px] {NAVIGATOR_SKIN.population}"
>
    <span class="habbo-icon icon-navigator-usercount"></span>
    <span class="min-w-[17px] whitespace-nowrap"
        ><FlashLabel
            text={String(population)}
            textStyle="u_bold"
            onloadfont={loadFlashFont}
            color={0xffffff}
        /></span
    >
</Border>
