<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { regionStyle } from '#base/ui/layout/layout';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import ProfileMetricList from './ProfileMetricList.svelte';
    import { profileLayout as layout } from './profileLayout.generated';

    const {
        total,
        rank,
        level,
        onrooms,
    }: { total?: number; rank?: number; level: number; onrooms: () => void } = $props();
    const r = layout.regions,
        rooms = 'itemlist1/middle/rooms_button',
        badges = 'itemlist1/middle/badgeCountRegion',
        levels = 'itemlist1/middle/levelRegion';
    const roomList = `${rooms}/itemlist_horizontal1` as const,
        badgeList = `${badges}/itemlist_horizontal1` as const,
        levelList = `${levels}/itemlist_horizontal1` as const;
    const counts = `${badgeList}/itemlist_horizontal3` as const;
    const box = (key: typeof rooms | typeof badges | typeof levels) =>
        regionStyle(layout, { ...r[key], x: r[key].absoluteX, y: r[key].absoluteY });
    type Label = Parameters<typeof layoutLabelProps>[0] & { y: number };
    type Bitmap =
        (typeof r)[`${typeof roomList | typeof badgeList | typeof levelList}/static_bitmap1`];
</script>

{#snippet caption(field: Label, text: string)}
    <span class="relative flex shrink-0" style:top={field.y + 'px'}
        ><FlashLabel
            inline
            autoSizeField
            {...layoutLabelProps(field)}
            {text}
            onloadfont={loadFlashFont}
        /></span
    >
{/snippet}
{#snippet image(field: Bitmap)}
    <img
        class="pixel-art relative max-w-none shrink-0 object-none object-center"
        style:top={field.y + 'px'}
        style:width={field.width + 'px'}
        style:height={field.height + 'px'}
        src={'/assets/flash/profile/icons/' + field.variables.asset_uri + '.png'}
        alt=""
    />
{/snippet}
<button type="button" class="cursor-pointer p-0" style={box(rooms)} onclick={onrooms}>
    <ProfileMetricList list={r[roomList]}>
        {@render image(r[`${roomList}/static_bitmap1`])}
        {@render caption(
            r[`${roomList}/rooms_link_text`],
            i18n.t(r[`${roomList}/rooms_link_text`].caption, 'Rooms'),
        )}
    </ProfileMetricList>
</button>
<div style={box(badges)}>
    <ProfileMetricList list={r[badgeList]}>
        {@render image(r[`${badgeList}/static_bitmap1`])}
        {@render caption(
            r[`${badgeList}/badgeCountLabel`],
            i18n.t(r[`${badgeList}/badgeCountLabel`].caption, 'Badges'),
        )}
        <div
            class="relative flex shrink-0"
            style:top={r[counts].y + 'px'}
            style:gap={r[counts].variables.spacing + 'px'}
        >
            {@render caption(r[`${counts}/badgeCount`], String(total ?? '–'))}
            {#if rank !== undefined && rank >= 0}{@render caption(
                    r[`${counts}/badgeRank`],
                    '(#' + rank + ')',
                )}{/if}
        </div>
    </ProfileMetricList>
</div>
<div style={box(levels)}>
    <ProfileMetricList list={r[levelList]}>
        {@render image(r[`${levelList}/static_bitmap1`])}
        {@render caption(
            r[`${levelList}/levelLabel`],
            i18n.t(r[`${levelList}/levelLabel`].caption, 'Level'),
        )}
        {@render caption(r[`${levelList}/levelValue`], String(level))}
    </ProfileMetricList>
</div>
