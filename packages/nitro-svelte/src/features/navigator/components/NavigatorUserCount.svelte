<script lang="ts">
    import Border from '#base/ui/Border.svelte';
    import { NAVIGATOR_SKIN } from '#base/theme/skins/navigator';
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
    <span class="min-w-[17px] whitespace-nowrap">{population}</span>
</Border>
