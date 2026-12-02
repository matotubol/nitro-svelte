<script lang="ts">
    import { getPlayerDetails, openProfile, user } from '#base/features/user/api';
    import { relationshipKinds } from '#base/features/friends/api';
    import { GroupBadge } from '#base/features/groups';
    import { openGroup } from '#base/features/groups/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { regionStyle, type LayoutRegion } from '#base/ui/layout/layout';
    import { croppedAvatarWidget } from '#base/ui/avatar/avatarWidget';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import BadgeInfo from '#base/ui/avatar/BadgeInfo.svelte';
    import { badgeDetailsLayout } from '../badgeDetailsLayout.generated';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Tooltip from '#base/ui/overlays/Tooltip.svelte';
    import FlashTooltip from '#base/ui/overlays/FlashTooltip.svelte';
    import PlayerMotto from './PlayerMotto.svelte';
    import type { RoomUnit } from '../../roomUnits.state.svelte';
    import { infostand } from '../infostand.state.svelte';
    import { playerLayout as layout } from '../playerLayout.generated';

    const { unit, onclose }: { unit: RoomUnit; onclose: () => void } = $props();
    const r = layout.regions;
    const list = 'info_border/infostand_element_list';
    const images = `${list}/image_and_badges_container` as const;
    const avatarLink = `${images}/avatar_image_profile_link` as const;
    const avatar = r[`${avatarLink}/avatar_image`];
    const badgeSlots = [0, 1, 2, 3, 4] as const;
    const badgeCell = r[`${images}/badge_group`];
    const listBox = r[list];
    const header = r[`${list}/profile_link`];
    const scoreFields = ['score_text', 'score_value'] as const;
    const box = (region: LayoutRegion) => regionStyle(layout, region);
    const own = $derived(unit.webId === user.userId);
    const details = $derived(getPlayerDetails(unit.webId));
    const favourite = $derived(details?.favouriteGroup);
    const guildId = $derived(unit.groupId ?? favourite?.groupId);
    const guildName = $derived(unit.groupName ?? favourite?.groupName ?? '');
    const guildCode = $derived(
        (favourite && favourite.groupId === guildId
            ? favourite.badgeCode
            : undefined) ??
            (guildId && guildId > 0 ? infostand.groupBadge(guildId) : undefined),
    );
    const serverMotto = $derived(unit.motto);
    const showSticker = $derived(serverMotto.toLowerCase().includes('crikey'));
    const profileHint = $derived(
        i18n.t('infostand.profile.link.tooltip', 'View profile'),
    );
    const homeLink = $derived(
        config
            .getString('link.format.userpage')
            ?.replace('%ID%', String(unit.webId))
            .replace('%username%', encodeURIComponent(unit.name)),
    );
    const showProfile = () => openProfile(unit.webId);
    let hoveringName = $state(false);
    const relations = r[`${list}/relationship_status_container`];
    const hand = r[`${list}/handitem_txt`];
</script>

{#snippet spacer(region: { width: number; height: number; color: string })}
    <div
        aria-hidden="true"
        style:width={region.width + 'px'}
        style:height={region.height + 'px'}
        style:background-color={region.color}
    ></div>
{/snippet}

<div class="player" style:width={r.info_border.width + 'px'}>
    <Border variant={r.info_border.style}>
        <div
            class="elements"
            style:padding={listBox.y + 'px ' + listBox.x + 'px'}
            style:gap={listBox.variables.spacing + 'px'}
        >
            <div
                class="flex"
                style:margin-left={header.x + 'px'}
                style:height={header.height + 'px'}
            >
                <FlashTooltip text={profileHint} delay={100}>
                    <button
                        type="button"
                        class="name"
                        onpointerenter={() => (hoveringName = true)}
                        onpointerleave={() => (hoveringName = false)}
                        onfocus={() => (hoveringName = true)}
                        onblur={() => (hoveringName = false)}
                        style:width={header.width + 'px'}
                        style:height={header.height + 'px'}
                        aria-label={unit.name}
                        onclick={showProfile}
                    >
                        <FlashLabel
                            {...layoutLabelProps(r[`${list}/profile_link/name_text`])}
                            text={unit.name}
                            color={hoveringName ? 0x91c2ff : 0xffffff}
                            onloadfont={loadFlashFont}
                            truncate
                        />
                    </button>
                </FlashTooltip>
            </div>
            {@render spacer(r[`${list}/images_spacer`])}
            <div
                class="relative"
                style:margin-left={r[images].x + 'px'}
                style:width={r[images].width + 'px'}
                style:height={r[images].height + 'px'}
            >
                <div style={box(r[`${images}/grey_bg`])}>
                    <Border
                        variant={r[`${images}/grey_bg`].style}
                        tint={r[`${images}/grey_bg`].color}
                        class="size-full"
                    />
                </div>
                <button
                    type="button"
                    class="avatar-link"
                    style={box(r[avatarLink])}
                    aria-label={profileHint}
                    onclick={showProfile}
                >
                    {#if !showSticker}
                        <span style={box(avatar)}>
                            <AvatarImage
                                figure={unit.figure}
                                gender={unit.gender}
                                {...croppedAvatarWidget(avatar)}
                            />
                        </span>
                    {/if}
                </button>
                {#each badgeSlots as index (index)}
                    {@const cell = r[`${images}/badge_${index}`]}
                    {@const badge = details?.badges?.find(
                        item => item.slot === index + 1,
                    )}
                    {#if badge}<div style={box(cell)}>
                            <BadgeInfo
                                layout={badgeDetailsLayout}
                                code={badge.code}
                                size={cell.width}
                                rarity={badge.rarity}
                                ownerCount={badge.ownerCount}
                            />
                        </div>{/if}
                {/each}
                {#if guildId && guildCode}
                    <div style={box(badgeCell)}>
                        <Tooltip
                            text={guildName}
                            placement="left"
                            offset={0}
                            chrome={false}
                        >
                            {#snippet content()}<Border variant={0} class="group-tip"
                                    ><FlashLabel
                                        text={guildName}
                                        textStyle="bold_advanced"
                                        onloadfont={loadFlashFont}
                                    /></Border
                                >{/snippet}
                            <button
                                type="button"
                                class="grid place-items-center"
                                style:width={badgeCell.width + 'px'}
                                style:height={badgeCell.height + 'px'}
                                aria-label={guildName}
                                onclick={() => openGroup(guildId)}
                            >
                                <GroupBadge code={guildCode} />
                            </button>
                        </Tooltip>
                    </div>
                {/if}
            </div>
            {@render spacer(r[`${list}/motto_spacer`])}
            <PlayerMotto
                text={serverMotto}
                {own}
                onsave={(value: string) => infostand.changeMotto(unit.webId, value)}
            />
            {#if details?.badgeRank !== undefined && details.badgeRank >= 0}
                {@render spacer(r[`${list}/badges_rank_spacer`])}
                {@const field = r[`${list}/badges_rank_region/badges_rank_text`]}
                <div style:height={r[`${list}/badges_rank_region`].height + 'px'}>
                    <FlashLabel
                        {...layoutLabelProps(field)}
                        text={i18n.t(field.caption, 'Badge rank: %rank%', {
                            rank: '#' + details.badgeRank,
                        })}
                        onloadfont={loadFlashFont}
                    />
                </div>
            {/if}
            {#if config.values['activity.point.display.enabled'] === true && unit.achievementScore !== undefined}
                {@render spacer(r[`${list}/score_spacer`])}
                {#each scoreFields as name (name)}
                    {@const field = r[`${list}/${name}`]}
                    <div style:height={field.height + 'px'}>
                        <FlashLabel
                            {...layoutLabelProps(field)}
                            text={'caption' in field
                                ? i18n.t(field.caption, 'Achievement score:')
                                : String(unit.achievementScore)}
                            onloadfont={loadFlashFont}
                        />
                    </div>
                {/each}
            {/if}
            {#if unit.carryItem && unit.carryItem > 0 && unit.carryItem < 999999}
                {@render spacer(r[`${list}/handitem_spacer`])}
                {@const item = i18n.t('handitem' + unit.carryItem)}
                <div
                    data-infostand-row="handitem"
                    class="pb-[5px]"
                    style:width={hand.width + 'px'}
                >
                    <FlashLabel
                        {...layoutLabelProps(hand)}
                        text={i18n.t(hand.caption, undefined, { item, ITEM: item })}
                        topAligned
                        onloadfont={loadFlashFont}
                    />
                </div>
            {/if}
            {@render spacer(r[`${list}/generic_spacer`])}
            {#if config.getBoolean('relationship.status.enabled')}
                <div
                    class="flex flex-col"
                    data-infostand-row="relationships"
                    style:width={relations.width + 'px'}
                    style:height={relations.height + 'px'}
                    style:gap={relations.variables.spacing + 'px'}
                >
                    {#each layout.relationships as row (row.name)}
                        {@const type = relationshipKinds.find(
                            kind => kind.name === row.name,
                        )?.type}
                        {@const entry = details?.relationships?.find(
                            item => item.type === type && item.count > 0,
                        )}
                        {#if entry}
                            {@const icon = r[row.icon]}
                            {@const link = r[row.link]}
                            {@const others = r[row.others]}
                            <div
                                class="relation"
                                style:height={r[row.row].height + 'px'}
                            >
                                <img
                                    class="relation-icon"
                                    width={icon.width}
                                    height={icon.height}
                                    src={'/assets/flash/profile/icons/' +
                                        icon.variables.asset_uri +
                                        '.png'}
                                    alt={row.name}
                                />
                                <button
                                    type="button"
                                    disabled={entry.userId <= 0}
                                    onclick={() => openProfile(entry.userId)}
                                >
                                    <FlashLabel
                                        {...layoutLabelProps(link)}
                                        text={entry.name}
                                        inline
                                        autoSizeField
                                        onloadfont={loadFlashFont}
                                    />
                                </button>
                                {#if entry.count > 1 && 'caption' in others}
                                    <FlashLabel
                                        {...layoutLabelProps(others)}
                                        text={i18n.t(
                                            others.caption,
                                            'and %amount% others',
                                            {
                                                amount: String(entry.count - 1),
                                                AMOUNT: String(entry.count - 1),
                                            },
                                        )}
                                        onloadfont={loadFlashFont}
                                    />
                                {/if}
                            </div>
                        {/if}
                    {/each}
                </div>
            {/if}
        </div>
        {#if showSticker}<span
                class="sticker"
                style={box(r['info_border/sticker_croco'])}
                ><img src="/assets/flash/infostand/sticker-croco.png" alt="" /></span
            >{/if}
        <span style={box(r['info_border/home_icon'])}>
            {#if homeLink}<a href={homeLink} target="habboMain" rel="noopener"
                    ><img
                        src="/assets/flash/infostand/house_icon.png"
                        alt={unit.name}
                    /></a
                >
            {:else}<img src="/assets/flash/infostand/house_icon.png" alt="" />{/if}
        </span>
        <button
            type="button"
            class="close"
            style={box(r['info_border/closebutton2'])}
            aria-label={i18n.t('generic.close', 'Close')}
            onclick={onclose}
            ><img src="/assets/flash/infostand/info_close.png" alt="" /></button
        >
    </Border>
</div>

<style>
    .player {
        max-width: 100%;
        color: white;
        font:
            9px/13px Goldfish,
            sans-serif;
    }
    .elements {
        display: flex;
        flex-direction: column;
    }
    button {
        cursor: pointer;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
    }
    button:focus-visible,
    a:focus-visible {
        outline: 1px solid white;
    }
    .name {
        text-align: left;
    }
    .avatar-link {
        overflow: visible;
    }
    img {
        image-rendering: var(--ui-image-rendering);
        max-width: none;
    }
    .sticker {
        pointer-events: none;
    }
    .close {
        display: grid;
        place-items: center;
    }
    .relation {
        display: flex;
        align-items: flex-start;
        overflow: hidden;
    }
    .relation button {
        flex: none;
    }
    .relation-icon {
        flex: none;
        object-fit: none;
        object-position: left top;
    }
    :global(.group-tip) {
        width: 263px;
        padding: 6px 8px;
        color: black;
    }
</style>
