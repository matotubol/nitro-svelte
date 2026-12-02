<script lang="ts">
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { badgeGlowColor } from '#base/theme/skins/badgeRarity';
    import { TimerBag } from '#base/lib/TimerBag';
    import BadgeGlowFilter from './BadgeGlowFilter.svelte';
    const {
        code,
        size = 40,
        rarity = 0,
        glow = false,
        glowRevision = 0,
        title,
    }: {
        code: string;
        size?: number;
        rarity?: number;
        glow?: boolean;
        glowRevision?: number;
        title?: string;
    } = $props();
    const id = $props.id();
    const filterId = 'badge-glow-' + id;
    const url = $derived(
        config
            .getString('badge.asset.url')
            ?.replace('%badgename%', encodeURIComponent(code)),
    );
    const glowColor = $derived(
        glow
            ? badgeGlowColor(rarity, config.values['badge_rarity.uncommon'] === true)
            : undefined,
    );
    let failedUrl = $state<string>();
    let bitmap = $state<{ url: string; width: number; height: number }>();
    const ready = $derived(bitmap !== undefined && bitmap.url === url);
    const glowKey = $derived(url + ':' + glowColor + ':' + glowRevision);
    let expiredGlowKey = $state<string>();
    $effect(() => {
        const key = glowKey;
        if (!url || glowColor === undefined || ready) return;
        const timers = new TimerBag();
        // AS3 abandons a pending pulse after five seconds; a later hover is a new request.
        timers.timeout(() => (expiredGlowKey = key), 5000);
        return () => timers.disposeAll();
    });
</script>

<span
    class="relative grid shrink-0 place-items-center"
    style:width="{size}px"
    style:height="{size}px"
    role="img"
    aria-label={i18n.badgeName(code)}
    title={title ?? i18n.badgeDescription(code)}
>
    {#if url && failedUrl !== url}
        {#if ready && glowColor !== undefined && expiredGlowKey !== glowKey}
            {#key glowKey}<BadgeGlowFilter id={filterId} color={glowColor} />{/key}
        {/if}
        {#key url}
            {@const source = url}
            <img
                src={source}
                alt=""
                class="badge-art pixel-art"
                style:left={bitmap
                    ? Math.trunc((size - bitmap.width) / 2) + 'px'
                    : undefined}
                style:top={bitmap
                    ? Math.trunc((size - bitmap.height) / 2) + 'px'
                    : undefined}
                style:visibility={ready ? undefined : 'hidden'}
                style:filter={ready &&
                glowColor !== undefined &&
                expiredGlowKey !== glowKey
                    ? `url(#${filterId})`
                    : undefined}
                loading="lazy"
                onload={event => {
                    const image = event.currentTarget;
                    if (!(image instanceof HTMLImageElement)) return;
                    bitmap = {
                        url: source,
                        width: image.naturalWidth,
                        height: image.naturalHeight,
                    };
                }}
                onerror={() => (failedUrl = source)}
            />
        {/key}
    {:else}<span class="max-w-full truncate px-1 text-[9px]">{code}</span>{/if}
</span>

<style>
    /* badge_image uses its frame for the pivot. Its bitmap is unstretched on both axes. */
    .badge-art {
        position: absolute;
        width: auto;
        height: auto;
        max-width: none;
        max-height: none;
        pointer-events: none;
    }
    @media (prefers-reduced-motion: reduce) {
        .badge-art {
            filter: none !important;
        }
    }
</style>
