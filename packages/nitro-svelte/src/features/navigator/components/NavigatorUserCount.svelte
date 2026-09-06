<script lang="ts">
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

<span
    class="inline-flex min-w-[34px] shrink-0 items-center justify-center gap-0.5 rounded-sm px-[3px] py-px text-[10px] leading-3 font-bold text-black"
    style:background-color={color}
>
    <span class="habbo-icon icon-navigator-usercount"></span>
    <span class="whitespace-nowrap">{population}</span>
</span>
