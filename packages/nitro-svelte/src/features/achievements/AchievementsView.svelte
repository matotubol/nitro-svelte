<script lang="ts">
    import { untrack } from 'svelte';
    import { innerWidth } from 'svelte/reactivity/window';
    import type { AchievementData } from '@nitrodevco/nitro-packets';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { socket } from '#base/runtime/net/socket.svelte';
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import { achievements } from './achievements.state.svelte';
    import {
        badgePresentation,
        categoryTiles,
        completion,
        earnedLevels,
        groupAchievements,
    } from './achievementModel';

    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { regionStyle, type LayoutRegion } from '#base/ui/layout/layout';
    import { achievementLayouts } from './achievementLayouts.generated';
    import AchievementProgressBar from './AchievementProgressBar.svelte';
    const layout = achievementLayouts.Achievements;
    const r = layout.regions;
    const tile = achievementLayouts.AchievementCategory;
    const slot = achievementLayouts.Achievement;

    const category = $derived(achievements.category);
    const selectedId = $derived(achievements.selectedId);
    $effect(() => () => achievements.closeBrowser());
    const groups = $derived(groupAchievements(achievements.entries));
    const entries = $derived(groups.get(category));
    const selected = $derived(
        entries?.find(item => item.achievementId === selectedId) ?? entries?.[0],
    );
    const total = $derived(completion(achievements.entries));
    const tiles = $derived(categoryTiles(groups));
    const columns = $derived((entries?.length ?? 0) > 24 ? 5 : 6);
    const slots = $derived(
        Array.from(
            { length: Math.max(columns * 2, entries?.length ?? 0) },
            (_, i) => entries?.[i],
        ),
    );
    const listHeight = $derived(
        4 + Math.min(4, Math.ceil(slots.length / columns)) * slot.height,
    );
    const categoryHeight = $derived(
        6 + Math.ceil(tiles.length / 3) * (tile.height + 5) - 5,
    );
    const height = $derived(
        achievements.status !== 'ready' || !groups.size
            ? 130
            : 45 +
                  (entries
                      ? r.achievements_header_cont.height +
                        4 +
                        listHeight +
                        (selected ? 4 + r.achievement_cont.height : 0)
                      : categoryHeight + 4 + r.categories_footer_cont.height),
    );
    const questArt = $derived(config.getString('image.library.questing.url'));
    const parentName = (code: string) =>
        i18n.t('quests.' + code + '.name', code.replaceAll('_', ' '));
    const countUnseen = (code: string) =>
        groups
            .get(code)
            ?.filter(item => achievements.unseen.includes(item.achievementId)).length ??
        0;
    function badgeText(item: AchievementData, kind: 'name' | 'desc') {
        const { code, base } = badgePresentation(item);
        const prefix = 'badge_' + kind + '_';
        const limit = String(
            item.finalLevel || item.level === 1 ? item.target : item.start,
        );
        return i18n.t(
            prefix + code,
            i18n.t(prefix + base, kind === 'name' ? base.replace(/^ACH_/, '') : ''),
            { limit },
        );
    }
    $effect(() => {
        void socket.epoch;
        if (socket.isAuthenticated) {
            untrack(() => {
                if (achievements.status !== 'ready') achievements.request();
            });
        }
    });
</script>

{#snippet label(
    region: LayoutRegion & {
        font: { size: number; bold: boolean; color: number; wrap: boolean };
    },
    text: string,
    centered = false,
    autoWidth = false,
)}
    <div
        class="text-field"
        class:centered
        style={regionStyle(layout, region)}
        class:auto-width={autoWidth}
        class:headline={region.font.size === 20}
        style:--midpoint={region.x + region.width / 2 + 'px'}
        style:--label-size={region.font.size + 'px'}
        style:color={'#' + region.font.color.toString(16).padStart(6, '0')}
    >
        <FlashLabel
            {text}
            textStyle={region.font.bold ? 'quest_bold' : 'quest_regular'}
            size={region.font.size}
            color={region.font.color}
            center={centered}
            onloadfont={loadFlashFont}
            wrap={region.font.wrap ? 15 : undefined}
            maxLines={region.font.wrap ? 3 : undefined}
        />
    </div>
{/snippet}

<FloatingPanel
    id="achievements"
    title={i18n.t('inventory.achievements', 'Achievements')}
    variant={3}
    width={layout.width}
    {height}
    initialX={Math.max(
        0,
        Math.round(((innerWidth.current ?? 1024) - layout.width) / 2),
    )}
    initialY={20}
    contentHorizontalInset={0}
    contentBottomInset={3}
    contentTopInset={33}
>
    <div class="browser">
        {#if achievements.status !== 'ready' || !groups.size}
            <div class="feedback">
                <FlashLabel
                    text={achievements.status === 'failed'
                        ? i18n.t(
                              'achievements.load.failed',
                              'Achievements could not be loaded.',
                          )
                        : achievements.status === 'ready'
                          ? i18n.t(
                                'achievements.empty',
                                'There are no achievements available.',
                            )
                          : i18n.t('generic.loading', 'Loading…')}
                    textStyle="quest_regular"
                    onloadfont={loadFlashFont}
                />
                {#if achievements.status === 'failed'}<Button
                        onclick={() => achievements.request()}
                        ><FlashLabel
                            text={i18n.t('generic.retry', 'Retry')}
                            textStyle="u_bold"
                            onloadfont={loadFlashFont}
                        /></Button
                    >{/if}
            </div>
        {:else if !entries}
            <div
                class="categories"
                style:margin-left={r.categories_cont.x + 'px'}
                style:height={categoryHeight + 'px'}
            >
                {#each tiles as code, index (code ?? index)}
                    {@const left = (tile.width + 8) * (index % 3)}
                    {@const top = 6 + (tile.height + 5) * Math.floor(index / 3)}
                    {#if code}
                        {@const count = completion(groups.get(code) ?? [])}
                        <button
                            type="button"
                            class="category"
                            style:left={left + 'px'}
                            style:top={top + 'px'}
                            aria-label={parentName(code)}
                            onclick={() => {
                                achievements.pick(
                                    code,
                                    groups.get(code)?.[0]?.achievementId ?? 0,
                                );
                            }}
                        >
                            <div class="tile-content">
                                {@render label(
                                    tile.regions.header_txt,
                                    parentName(code),
                                    true,
                                    true,
                                )}
                                {#if questArt}<div
                                        class="image-box"
                                        style={regionStyle(
                                            tile,
                                            tile.regions.category_pic_bitmap,
                                        )}
                                    >
                                        <img
                                            src={questArt +
                                                'ach_category_' +
                                                encodeURIComponent(code) +
                                                '.png'}
                                            alt=""
                                        />
                                    </div>{/if}
                                {@render label(
                                    tile.regions.completion_txt,
                                    count.earned + '/' + count.levels,
                                    true,
                                    true,
                                )}
                            </div>
                            {#if countUnseen(code)}
                                <div
                                    style={regionStyle(
                                        tile,
                                        tile.regions.unseen_count_border,
                                    )}
                                >
                                    <Border variant={7} tint="#de4637" class="h-full"
                                        ><FlashLabel
                                            text={String(countUnseen(code))}
                                            textStyle="u_bold"
                                            color={0xffffff}
                                            center
                                            onloadfont={loadFlashFont}
                                        /></Border
                                    >
                                </div>
                            {/if}
                        </button>
                    {:else if code === undefined}<div
                            class="category empty"
                            style:left={left + 'px'}
                            style:top={top + 'px'}
                            aria-hidden="true"
                        ></div>{/if}
                {/each}
            </div>
            <footer style:height={r.categories_footer_cont.height + 'px'}>
                <AchievementProgressBar
                    x={72}
                    y={1}
                    width={246}
                    current={total.earned}
                    max={total.levels}
                    levelKey="total"
                    textKey="achievements.categories.totalprogress"
                />
                {@render label(
                    r.achievement_score_txt,
                    i18n.t(
                        'achievements.categories.score',
                        'Achievement score: %score%',
                        { score: String(achievements.score) },
                    ),
                    true,
                )}
            </footer>
        {:else}
            {@const count = completion(entries)}
            <div
                class="parent-heading"
                style:height={r.achievements_header_cont.height + 'px'}
            >
                <button
                    type="button"
                    class="back"
                    style={regionStyle(layout, r.back_button)}
                    aria-label={i18n.t('generic.back', 'Back')}
                    onclick={() => {
                        achievements.back();
                    }}
                    ><img
                        src="/assets/flash/achievements/back-arrow.png"
                        alt=""
                    /></button
                >
                {#if questArt}<div
                        class="image-box"
                        style={regionStyle(layout, r.category_pic_bitmap)}
                    >
                        <img
                            src={questArt +
                                'achicon_' +
                                encodeURIComponent(category) +
                                '.png'}
                            alt=""
                        />
                    </div>{/if}
                {@render label(r.category_name_txt, parentName(category))}
                {@render label(
                    r.category_progress_txt,
                    i18n.t(
                        'achievements.details.categoryprogress',
                        '%progress%/%limit% badges collected',
                        { progress: String(count.earned), limit: String(count.levels) },
                    ),
                )}
            </div>
            <div
                class="badge-list"
                style:margin-left={r.achievements_list.x + 'px'}
                style:height={listHeight + 'px'}
                class:scrolling={columns === 5}
            >
                <div
                    class="slots"
                    style:grid-template-columns={'repeat(' +
                        columns +
                        ',' +
                        slot.width +
                        'px)'}
                >
                    {#each slots as entry, index (entry?.achievementId ?? 'empty' + index)}
                        {#if entry}
                            <button
                                type="button"
                                class="slot"
                                class:unseen={achievements.unseen.includes(
                                    entry.achievementId,
                                )}
                                class:locked={earnedLevels(entry) === 0}
                                aria-label={badgeText(entry, 'name')}
                                aria-pressed={selected?.achievementId ===
                                    entry.achievementId}
                                onclick={() => {
                                    achievements.pick(category, entry.achievementId);
                                }}
                            >
                                <div
                                    class="image-box"
                                    style={regionStyle(
                                        slot,
                                        slot.regions.achievement_pic_bitmap,
                                    )}
                                >
                                    <BadgeImage code={badgePresentation(entry).code} />
                                </div>
                            </button>
                        {:else}<div class="slot" aria-hidden="true"></div>{/if}
                    {/each}
                </div>
            </div>
            {#if selected}
                <div
                    class="detail"
                    style:margin-left={r.achievement_cont.x + 'px'}
                    style:width={r.achievement_cont.width + 'px'}
                    style:height={r.achievement_cont.height + 'px'}
                >
                    <Border variant={0} tint="#cccccc" class="h-full">
                        <div
                            class="image-box"
                            class:locked={earnedLevels(selected) === 0}
                            style={regionStyle(layout, r.achievement_pic_bitmap)}
                        >
                            <div class="zoom">
                                <BadgeImage code={badgePresentation(selected).code} />
                            </div>
                        </div>
                        {@render label(
                            r.achievement_name_txt,
                            badgeText(selected, 'name'),
                        )}
                        {@render label(
                            r.achievement_desc_txt,
                            badgeText(selected, 'desc'),
                        )}
                        {@render label(
                            r.level_txt,
                            i18n.t(
                                'achievements.details.level',
                                'Level %level%/%limit%',
                                {
                                    level: String(earnedLevels(selected)),
                                    limit: String(selected.levelCount),
                                },
                            ),
                            true,
                        )}
                        {#if !selected.finalLevel && selected.displayMethod !== 1}
                            <AchievementProgressBar
                                x={115}
                                y={93}
                                width={180}
                                current={selected.current - selected.start}
                                max={selected.target - selected.start}
                                start={selected.start}
                                levelKey={selected.achievementId + '/' + selected.level}
                                textKey="achievements.details.progress"
                            />
                        {/if}
                    </Border>
                </div>
            {/if}
        {/if}
    </div>
</FloatingPanel>

<style>
    .browser {
        font-family: Ubuntu, sans-serif;
        font-size: 12px;
        line-height: 15px;
        color: #000;
        flex: 1;
        overflow-x: hidden;
        overflow-y: auto;
        min-height: 0;
    }
    .feedback {
        padding: 12px;
        display: grid;
        gap: 8px;
    }
    .categories,
    footer,
    .parent-heading,
    .detail,
    .slots,
    .tile-content {
        position: relative;
    }
    footer,
    .badge-list,
    .detail {
        margin-top: 4px;
    }
    .category,
    .slot {
        cursor: pointer;
        border: 0;
        padding: 0;
        background-repeat: no-repeat;
        image-rendering: pixelated;
    }
    .category {
        position: absolute;
        width: 112px;
        height: 105px;
        background-image: url('/assets/flash/achievements/achievement_background_active_1.png');
    }
    .category.empty {
        background: url('/assets/flash/achievements/achievement_category_bkg_empty_3.png')
            0 1px no-repeat;
        cursor: default;
    }
    .category:is(:hover, :focus-visible) {
        background-image: url('/assets/flash/achievements/achievement_background_active_2.png');
    }
    .category.empty:hover {
        background-image: url('/assets/flash/achievements/achievement_category_bkg_empty_3.png');
    }
    .tile-content {
        position: absolute;
        inset: 1px auto auto 1px;
        width: 115px;
        height: 104px;
    }
    .category:is(:hover, :focus-visible) .tile-content {
        left: 0;
        top: 0;
    }
    .text-field {
        display: grid;
        align-content: start;
        padding: 2px 0;
        box-sizing: border-box;
        line-height: 1.25;
        font-size: var(--label-size);
        pointer-events: none;
    }
    .text-field.centered {
        text-align: center;
    }
    .text-field.auto-width {
        left: calc(var(--midpoint) + 2px) !important;
        transform: translateX(-50%);
        width: max-content !important;
    }
    .image-box {
        display: grid;
        place-items: center;
        pointer-events: none;
    }
    .image-box img,
    .back img,
    .zoom {
        image-rendering: pixelated;
    }
    .parent-heading {
        background: #8899a2;
        border-bottom: 1px solid black;
        margin-inline: 0;
    }
    .back {
        cursor: pointer;
        padding: 0;
    }
    .slots {
        display: grid;
        padding-top: 3px;
    }
    .badge-list {
        overflow-x: clip;
        overflow-y: hidden;
    }
    .badge-list.scrolling {
        overflow-y: auto;
        width: 367px;
    }
    .scrolling .slots {
        column-gap: 5px;
    }
    .slot {
        position: relative;
        width: 62px;
        height: 60px;
        background-image: url('/assets/flash/achievements/achievement_inactive.png');
    }
    .slot[aria-pressed='true'] {
        background-image: url('/assets/flash/achievements/achievement_active.png');
    }
    .slot.unseen:not([aria-pressed='true']) {
        background-color: #c4ff7f;
        background-blend-mode: multiply;
    }
    .image-box > img {
        max-width: none;
        max-height: none;
    }
    .tile-content .image-box > img {
        transform: translate(-2px, -1px);
    }
    .headline {
        margin-top: -1px;
    }
    .locked :global(.badge-art) {
        filter: grayscale(1);
    }
    .zoom {
        transform: translate(-1px, -1px) scale(2);
    }
</style>
