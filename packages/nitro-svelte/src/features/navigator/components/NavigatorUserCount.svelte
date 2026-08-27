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

<span class="usercount" style:background-color={color}>
    <span class="habbo-icon icon-navigator-usercount"></span>
    <span class="count">{population}</span>
</span>

<style>
    .usercount {
        display: inline-flex;
        min-width: 34px;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        gap: 2px;
        padding: 1px 3px;
        border-radius: 3px;
        color: #000000;
        font-size: 10px;
        font-weight: 700;
        line-height: 12px;
    }

    .count {
        /* the icon is fixed width; the number takes what is left without wrapping */
        white-space: nowrap;
    }
</style>
