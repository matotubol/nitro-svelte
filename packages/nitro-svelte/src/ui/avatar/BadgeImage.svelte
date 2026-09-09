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
    let loadedUrl = $state<string>();
    const glowKey = $derived(url + ':' + glowColor + ':' + glowRevision);
    let expiredGlowKey = $state<string>();
    $effect(() => {
        const key = glowKey;
        if (!url || glowColor === undefined || loadedUrl === url) return;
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
    aria-label={i18n.t(`badge_name_${code}`, code)}
    title={title ?? i18n.t(`badge_desc_${code}`, '')}
>
    {#if url && failedUrl !== url}
        {#if loadedUrl === url && glowColor !== undefined && expiredGlowKey !== glowKey}
            {#key glowKey}<BadgeGlowFilter id={filterId} color={glowColor} />{/key}
        {/if}
        <img
            src={url}
            alt=""
            class="badge-art max-h-full max-w-full [image-rendering:pixelated]"
            style:filter={loadedUrl === url &&
            glowColor !== undefined &&
            expiredGlowKey !== glowKey
                ? `url(#${filterId})`
                : undefined}
            loading="lazy"
            onload={() => (loadedUrl = url)}
            onerror={() => (failedUrl = url)}
        />
    {:else}<span class="max-w-full truncate px-1 text-[9px]">{code}</span>{/if}
</span>

<style>
    @media (prefers-reduced-motion: reduce) {
        .badge-art {
            filter: none !important;
        }
    }
</style>
