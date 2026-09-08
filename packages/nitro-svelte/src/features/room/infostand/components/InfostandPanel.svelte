<script lang="ts">
    import type { Snippet } from 'svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    const {
        title,
        player = false,
        onclose,
        children,
    }: {
        title: string;
        player?: boolean;
        onclose: () => void;
        children: Snippet;
    } = $props();
</script>

<Border
    variant={player ? 1 : 2}
    tint={player ? undefined : '#3d3d3d'}
    class="w-[190px] shrink-0 p-[10px] text-[12px] leading-[15px] text-white"
>
    <button
        type="button"
        class="absolute top-[6px] right-[4px] grid h-[16px] w-[18px] place-items-center hover:brightness-125"
        aria-label={i18n.t('generic.close', 'Close')}
        onclick={onclose}
    >
        <img
            src="/assets/flash/infostand/info_close.png"
            alt=""
            width="13"
            height="13"
        />
    </button>
    <div
        class="mb-[5px] min-h-[12px] font-bold break-words {player
            ? 'w-[153px] pr-2'
            : 'w-[159px]'}"
        class:pl-[18px]={player}
    >
        {title}
    </div>
    {#if player}<img
            class="absolute top-[11px] left-[8px]"
            src="/assets/flash/infostand/house_icon.png"
            width="16"
            height="15"
            alt=""
        />{/if}
    {@render children()}
</Border>
