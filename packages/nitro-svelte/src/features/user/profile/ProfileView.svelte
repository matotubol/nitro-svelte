<script lang="ts">
    import { AvatarGenderType } from '@nitrodevco/nitro-api';
    import { innerWidth, innerHeight } from 'svelte/reactivity/window';
    import { GroupMemberships } from '#base/features/groups';
    import { friends, relationshipKinds } from '#base/features/friends/api';
    import {
        getOwnedBadges,
        loadOwnedBadges,
        ownedBadgeLoadState,
        openBadgeInventory,
    } from '#base/features/inventory/api';
    import { openOwnerRooms } from '#base/features/navigator/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import { croppedAvatarWidget } from '#base/ui/avatar/avatarWidget';
    import { skinTintMatrix } from '#base/theme/skins/surface';
    import BadgeInfo from '#base/ui/avatar/BadgeInfo.svelte';
    import { badgeDetailsLayout } from './badgeDetailsLayout.generated';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    import ProfileLink from './ProfileLink.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import { user } from '../user.state.svelte';
    import { getPlayerDetails } from './playerDetails.state.svelte';
    import { profile } from './profile.state.svelte';
    import { profileLayout as layout } from './profileLayout.generated';
    import ProfileField from './ProfileField.svelte';
    import ProfileMetrics from './ProfileMetrics.svelte';
    import { shinyButtonLabel } from '#base/runtime/windows/shinyButtonLabel.generated';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import ProfileBlocking from './ProfileBlocking.svelte';
    import { profileLastLogin } from './profileText';

    const acceptFilter = $props.id();
    const r = layout.regions;
    type Key = keyof typeof r;
    const left = 'itemlist1/top/top_left';
    const info = 'itemlist1/top/top_left/user_info';
    const right = 'itemlist1/top/top_right';
    const buttonInsets = shinyButtonLabel.variables.margins;
    const bottom = 'itemlist1/bottom_container';
    let findFriendsFor = $state<number | null>(null);
    const slots = [0, 1, 2, 3, 4] as const;
    const dividers = [
        'itemlist1/top/spacer',
        'itemlist1/spacer',
        'itemlist1/spacer_4',
        'itemlist1/middle/spacer',
        'itemlist1/middle/rooms_button/spacer',
        'itemlist1/middle/badgeCountRegion/spacer',
        'itemlist1/middle/levelRegion/spacer',
    ] as const;
    const data = $derived(profile.data);
    const own = $derived(!!data && data.userId === user.userId);
    const equipment = $derived(data && getPlayerDetails(data.userId));
    const friendship = $derived(data && friends.status(data.userId));
    const width = $derived(Math.min(layout.width, innerWidth.current ?? layout.width));
    const height = $derived(
        Math.min(layout.height, (innerHeight.current ?? layout.height + 72) - 72),
    );
    const margins = layout.variables;
    const horizontalInset = Number(margins.margin_left);
    const topInset = Number(margins.margin_top);
    const bottomInset = Number(margins.margin_bottom);
    const bodyWidth = layout.width - horizontalInset - Number(margins.margin_right);
    const bodyHeight = layout.height - topInset - bottomInset;
    const fit = $derived(
        Math.min(
            1,
            (width - horizontalInset - Number(margins.margin_right)) / bodyWidth,
            (height - topInset - bottomInset) / bodyHeight,
        ),
    );
    const friendCount = $derived(
        own ? (friends.friendCount ?? data?.friendCount) : data?.friendCount,
    );
    const badgeTotal = $derived(
        data?.badgeSummary?.total ??
            (own && ownedBadgeLoadState() === 'ready'
                ? getOwnedBadges().length
                : undefined),
    );
    $effect(() => {
        if (own && data?.badgeSummary === undefined) loadOwnedBadges();
    });
    function box(key: Key) {
        const region = r[key];
        return regionStyle(layout, {
            ...region,
            x: region.absoluteX,
            y: region.absoluteY,
        });
    }
</script>

{#snippet field(key: Key, fallback: string, values?: Record<string, string>)}
    <div class="field" style={box(key)}>
        <ProfileField positioned region={r[key]} {fallback} {values} />
    </div>
{/snippet}
{#snippet value(key: Key, text: string)}
    <div class="field" style={box(key)}>
        <ProfileField positioned region={r[key]} {text} />
    </div>
{/snippet}
{#snippet art(key: Key, image: string, alt = '')}
    {@const region = r[key]}
    {@const fallback = '/assets/flash/profile/icons/' + image}
    {@const uri =
        'variables' in region && 'asset_uri' in region.variables
            ? region.variables.asset_uri
            : ''}
    {@const library = config.getString('image.library.url')}
    {@const src =
        library && uri.startsWith('${image.library.url}')
            ? uri.replace('${image.library.url}', library)
            : fallback}
    <img
        class="asset"
        {src}
        onerror={event => {
            const target = event.currentTarget;
            if (target.getAttribute('src') !== fallback)
                target.setAttribute('src', fallback);
        }}
        {alt}
        style={box(key)}
    />
{/snippet}

<FloatingPanel
    id="profile"
    keepInViewport
    variant={layout.style}
    frameTint={layout.color}
    title={i18n.t('extendedprofile.caption', 'User Profile')}
    {width}
    {height}
    contentHorizontalInset={horizontalInset}
    contentTopInset={topInset}
    contentBottomInset={bottomInset}
    initialX={Math.max(0, Math.floor(((innerWidth.current ?? width) - width) / 2))}
    initialY={Math.max(0, Math.floor(((innerHeight.current ?? height) - height) / 2))}
    onclose={() => profile.close()}
>
    {#if data}
        <div
            class="profile"
            style:width={bodyWidth + 'px'}
            style:height={bodyHeight + 'px'}
            style:zoom={fit < 1 ? fit : undefined}
        >
            {#key data.userId}<ProfileBlocking userId={data.userId} {own}>
                    {#each dividers as key (key)}<div
                            style={box(key)}
                            style:background-color={r[key].color}
                        ></div>{/each}
                    <div class="avatar" style={box(`${left}/avatar/avatar_image`)}>
                        <AvatarImage
                            figure={data.figure}
                            gender={own ? user.info.sex : AvatarGenderType.Unisex}
                            {...croppedAvatarWidget(r[`${left}/avatar/avatar_image`])}
                        />
                    </div>
                    {@render field(`${info}/user_name`, '<b>%username%</b>', {
                        username: data.userName,
                    })}
                    {@render value(`${info}/motto_txt`, data.motto)}
                    {@render field(
                        `${info}/user_created`,
                        '<b>Created:</b> %created%',
                        {
                            created: data.creationDate,
                        },
                    )}
                    {@render field(
                        `${info}/user_last_login`,
                        '<b>Last login:</b> %lastlogin%',
                        {
                            lastlogin: profileLastLogin(data.lastAccessSinceInSeconds),
                        },
                    )}
                    {#if config.values['activity.point.display.enabled'] === true}
                        {@render field(
                            `${info}/user_activity_points`,
                            '<b>Activity points:</b> %activitypoints%',
                            { activitypoints: String(data.achievementScore) },
                        )}
                    {/if}
                    {#if data.onlineStatus === 2}
                        {@render art(
                            `${info}/status/online_offline_container/hidden_icon`,
                            'hidden_icon.png',
                            'Online status hidden',
                        )}
                    {:else if data.isOnline}
                        {@render art(
                            `${info}/status/online_offline_container/online_icon`,
                            'online_icon.png',
                            'Online',
                        )}
                    {:else}
                        {@render art(
                            `${info}/status/online_offline_container/offline_icon`,
                            'offline_icon.png',
                            'Offline',
                        )}
                    {/if}
                    {#if own || friendship === 'friends' || (friendship === 'loading' && data.isFriend)}
                        {@const check = r[`${info}/status/friendstatus/ok_icon`]}
                        <span
                            style={box(`${info}/status/friendstatus/ok_icon`)}
                            aria-hidden="true"
                        >
                            <svg class="absolute size-0"
                                ><defs
                                    ><filter
                                        id={acceptFilter}
                                        color-interpolation-filters="sRGB"
                                        ><feColorMatrix
                                            type="matrix"
                                            values={skinTintMatrix(check.color)}
                                        /></filter
                                    ></defs
                                ></svg
                            >
                            <img
                                class="asset"
                                style:filter={'url(#' + acceptFilter + ')'}
                                src={'/assets/images/layouts/avatar_menu_icon_' +
                                    check.style +
                                    '.png'}
                                alt=""
                            />
                        </span>
                        {@render value(
                            `${info}/status/friendstatus/status_txt`,
                            own
                                ? i18n.t('extendedprofile.me', "That's me")
                                : i18n.t('extendedprofile.friend', 'Friend'),
                        )}
                    {:else if friendship === 'pending'}
                        {@render field(
                            `${info}/status/friendstatus/friend_request_sent_txt`,
                            'Friend request sent',
                        )}
                    {:else if friendship === 'incoming' || friends.canRequest(data.userId)}
                        {@const incoming = friendship === 'incoming'}
                        {@const key =
                            `${info}/status/friendstatus/addasfriend_button` as const}
                        {@const button = r[key]}
                        <Button
                            variant={button.style}
                            style={box(key)}
                            disabled={incoming &&
                                friends.acceptingIds.includes(data.userId)}
                            onclick={() =>
                                incoming
                                    ? friends.respond(data.userId, true)
                                    : friends.request(data.userId)}
                        >
                            <span
                                class="absolute grid place-items-center"
                                style:inset={buttonInsets.top +
                                    'px ' +
                                    buttonInsets.right +
                                    'px ' +
                                    buttonInsets.bottom +
                                    'px ' +
                                    buttonInsets.left +
                                    'px'}
                            >
                                <FlashLabel
                                    inline
                                    autoSizeField
                                    {...layoutLabelProps(button)}
                                    text={incoming
                                        ? i18n.t(
                                              'widget.friendrequest.accept',
                                              'Accept',
                                          )
                                        : i18n.t(button.caption, 'Add as a friend')}
                                    onloadfont={loadFlashFont}
                                />
                            </span>
                        </Button>
                    {/if}
                    {#if own}
                        <ProfileLink
                            region={r[`${left}/change_own_attributes/change_looks`]}
                            fallback="Change Looks"
                            onclick={() => windows.show('avatarEditor')}
                        />
                        <ProfileLink
                            region={r[`${left}/change_own_attributes/change_badges`]}
                            fallback="Change Badges"
                            onclick={openBadgeInventory}
                        />
                    {/if}
                    <div style={box(`${left}/badges`)}>
                        <Border
                            variant={r[`${left}/badges`].style}
                            tint={r[`${left}/badges`].color}
                            class="size-full"
                        />
                    </div>
                    {#each slots as index (index)}
                        {@const badge = equipment?.badges?.find(
                            b => b.slot === index + 1,
                        )}
                        {#if badge}<div
                                class="badge"
                                style={box(`${left}/badges/badge_${index}`)}
                            >
                                <BadgeInfo
                                    layout={badgeDetailsLayout}
                                    code={badge.code}
                                    rarity={badge.rarity}
                                    ownerCount={badge.ownerCount}
                                    size={r[`${left}/badges/badge_${index}`].width}
                                    placement="right"
                                />
                            </div>{/if}
                    {/each}
                    {@render field(`${right}/friend_count`, '<b>Friends:</b> %count%', {
                        count:
                            friendCount === undefined || friendCount < 0
                                ? '-'
                                : String(friendCount),
                    })}
                    {#if config.values['relationship.status.enabled'] !== false && equipment?.relationships}
                        {@render field(
                            `${right}/rel_status_label_txt`,
                            'Relationship status',
                        )}
                        {#each layout.relationships as { name: kind, icon, text, border, link, head, summary } (kind)}
                            {@const type = relationshipKinds.find(
                                item => item.name === kind,
                            )?.type}
                            {@const person = equipment.relationships.find(
                                entry => entry.type === type && entry.count > 0,
                            )}
                            {@render art(icon, r[icon].variables.asset_uri + '.png')}
                            <div style={box(border)}>
                                <Border variant={r[border].style} class="size-full" />
                            </div>
                            <button
                                type="button"
                                class="relation"
                                style={box(link)}
                                onclick={() => {
                                    if (person && person.userId > 0)
                                        profile.open(person.userId);
                                    else findFriendsFor = data.userId;
                                }}
                            >
                                <ProfileField
                                    region={r[text]}
                                    text={person?.name ??
                                        i18n.t(
                                            'extendedprofile.add.friends',
                                            'Add friends',
                                        )}
                                    truncate
                                />
                            </button>
                            {#if person}
                                <div style={box(head)}>
                                    <AvatarImage
                                        figure={person.figure}
                                        gender={AvatarGenderType.Unisex}
                                        {...croppedAvatarWidget(r[head])}
                                    />
                                </div>
                                {#if person.count > 1}
                                    {@render value(
                                        summary,
                                        i18n.t(
                                            'extendedprofile.relstatus.others.' + kind,
                                            'and %count% others',
                                            { count: String(person.count - 1) },
                                        ),
                                    )}
                                {/if}
                            {:else}
                                {@render value(
                                    summary,
                                    i18n.t(
                                        'extendedprofile.no.friends.in.this.category',
                                        'No friends in this category',
                                    ),
                                )}
                            {/if}
                        {/each}
                    {/if}
                    <ProfileMetrics
                        total={badgeTotal}
                        rank={data.badgeSummary?.rank}
                        level={data.accountLevel}
                        onrooms={() => openOwnerRooms(data.userName)}
                    />
                    {#if data.isHidden && !own}
                        <div style={box(`${bottom}/full_profile_hidden`)}>
                            <Border
                                variant={r[`${bottom}/full_profile_hidden`].style}
                                tint={r[`${bottom}/full_profile_hidden`].color}
                                class="size-full"
                            />
                        </div>
                        {@render field(
                            `${bottom}/full_profile_hidden/text1`,
                            'The full profile of this user is hidden',
                        )}
                    {:else}
                        <div style={box(bottom)}>
                            {#key data.userId}<GroupMemberships
                                    guilds={data.guilds}
                                    isOwnProfile={own}
                                >
                                    {#snippet countLabel()}
                                        <ProfileField
                                            region={r[
                                                `${bottom}/bottom/all_groups/total_group_count`
                                            ]}
                                            fallback="<b>Groups:</b> %count%"
                                            values={{
                                                count: String(data.guilds.length),
                                            }}
                                        />
                                    {/snippet}
                                </GroupMemberships>{/key}
                        </div>
                    {/if}
                </ProfileBlocking>{/key}
        </div>
    {:else if profile.timedOut}
        <p role="status">
            {i18n.t('generic.error', 'The profile could not be loaded.')}
        </p>
        <Button onclick={() => profile.open(profile.targetId)}
            >{i18n.t('generic.retry', 'Retry')}</Button
        >
    {:else}
        <p role="status">{i18n.t('generic.loading', 'Loading…')}</p>
    {/if}
</FloatingPanel>
{#if data && findFriendsFor === data.userId}
    <AlertDialog
        title={i18n.t('extendedprofile.add.friends.alert.title', 'Leave room?')}
        message={i18n.t(
            'extendedprofile.add.friends.alert.body',
            'This link will take you to a friend finding room and will cause you to leave the room you are currently in!',
        )}
        onclose={() => (findFriendsFor = null)}
        onconfirm={() => {
            findFriendsFor = null;
            friends.findNewFriends();
            profile.close();
        }}
    />
{/if}

<style>
    .profile {
        overflow: clip;
        position: relative;
        flex: none;
        min-height: 0;
        color: #000;
    }
    .field {
        display: flex;
        align-items: flex-start;
        flex-wrap: nowrap;
        padding: 0;
        text-align: left;
    }
    .relation {
        padding: 1px 0;
        line-height: 1.2;
        text-align: left;
    }
    .asset {
        image-rendering: var(--ui-image-rendering);
        pointer-events: none;
        object-fit: none;
        object-position: left top;
    }
    .badge {
        display: grid;
        place-items: center;
    }

    .relation {
        background: transparent;
        border: 0;
        cursor: pointer;
    }
</style>
