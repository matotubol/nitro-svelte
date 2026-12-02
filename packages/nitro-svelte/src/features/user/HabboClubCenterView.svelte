<script lang="ts">
    import { innerHeight, innerWidth } from 'svelte/reactivity/window';
    import { untrack } from 'svelte';
    import { catalogNavigation, clubGiftSummary } from '#base/features/catalog/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import { user } from './user.state.svelte';

    const assets = '/assets/flash/habboclub/';
    const active = $derived(user.clubDaysRemaining > 0);
    const status = $derived(
        active ? 'active' : user.wasClubMember ? 'expired' : 'none',
    );
    const benefits = $derived(
        i18n.t(
            'catalog.hc.benefits',
            'More clothes and colours, wardrobe slots, dances, chat styles and room layouts.',
        ),
    );
    const paydayInfo = $derived(
        i18n.t(
            'catalog.hc.payday_unavailable',
            'HC Payday rewards are unavailable on this hotel.',
        ),
    );
    let help = $state<'benefits' | 'payday'>();
    $effect(() => {
        void user.clubDaysRemaining;
        untrack(() => clubGiftSummary.refresh());
    });
</script>

{#snippet heading(text: string, color: number)}
    <FlashLabel
        {text}
        textStyle="u_bold"
        size={16}
        {color}
        onloadfont={loadFlashFont}
    />
{/snippet}

<FloatingPanel
    id="hcCenter"
    title={i18n.t('generic.hccenter', 'HC Center')}
    variant={3}
    width={460}
    height={597}
    contentTopInset={32}
    contentBottomInset={5}
    edgeToEdge
    initialX={Math.max(0, ((innerWidth.current ?? 1024) - 460) / 2)}
    initialY={Math.max(0, ((innerHeight.current ?? 768) - 597) / 2)}
>
    {#snippet controls()}
        <button
            type="button"
            class="help-button"
            aria-label={i18n.t('generic.help', 'Help')}
            onclick={() => (help = 'benefits')}>?</button
        >
    {/snippet}
    <div class="scroll">
        <div class="center-body">
            <header class="cover">
                <img
                    src={assets + 'hc_center_hc_center_cover.png'}
                    width="459"
                    height="137"
                    alt="Habbo Club"
                />
                <Button
                    family="buttonThick"
                    variant={6}
                    tint="#54c32e"
                    class="buy"
                    onclick={() => catalogNavigation.open('habbo_club')}
                >
                    {active
                        ? i18n.t('hccenter.btn.extend', 'Buy more HC')
                        : i18n.t('hccenter.btn.buy', 'Buy HC')}
                </Button>
            </header>
            <div class="avatar">
                <AvatarImage
                    figure={user.figure}
                    gender={user.gender}
                    scale={2}
                    direction={4}
                    offsetY={0}
                />
            </div>
            <section class="status">
                <strong
                    >{i18n.t(
                        'hccenter.status.' + status,
                        active
                            ? 'HC Status: Active'
                            : user.wasClubMember
                              ? 'HC Status: Expired'
                              : 'HC Status: Inactive',
                    )}</strong
                >
                {#if active}
                    <p>
                        {i18n.t('catalog.hc.time_left', 'Time left:')}
                        <b>{user.clubDaysRemaining} d</b>
                    </p>
                {:else}
                    <p>
                        {i18n.t(
                            'catalog.hc.join_info',
                            'Join Habbo Club to unlock HC benefits.',
                        )}
                    </p>
                {/if}
            </section>
            <section class="payday">
                {@render heading(
                    i18n.t('hccenter.special.title', 'HC Payday'),
                    0xffffff,
                )}
                <p>
                    {i18n.t(
                        'hccenter.special.info',
                        'HC members get credits back from catalog purchases each month.',
                    )}
                </p>
                <button
                    class="info-link"
                    type="button"
                    onclick={() => (help = 'payday')}
                    >{i18n.t('hccenter.special.infolink', 'Learn more...')}</button
                >
            </section>
            <aside
                class="postit"
                aria-label={i18n.t('hccenter.special.title', 'HC Payday')}
            >
                {@render heading(
                    i18n.t('hccenter.special.time.title', 'HC Payday is in:'),
                    0x683203,
                )}
                <div class="payday-time">
                    <img
                        src={assets + 'hc_center_hc_center_timer.png'}
                        width="24"
                        height="24"
                        alt=""
                    />
                    {i18n.t('catalog.hc.payday_unscheduled', 'No payday scheduled')}
                </div>
            </aside>
            <section class="gifts">
                {@render heading(i18n.t('catalog.hc.gifts.title', 'HC Gift'), 0xffffff)}
                <p>
                    {clubGiftSummary.available > 0
                        ? i18n.t(
                              'hccenter.unclaimedgifts',
                              'You have %unclaimedgifts% gifts to choose.',
                              { unclaimedgifts: String(clubGiftSummary.available) },
                          )
                        : i18n.t(
                              'catalog.hc.gifts.unlock_info',
                              'Choose one gift when you reach a new HC-day requirement.',
                          )}
                </p>
                <Button
                    family="buttonThick"
                    variant={3}
                    tint="#3399cc"
                    class="gift-button"
                    onclick={() => catalogNavigation.open('club_gifts')}
                >
                    {clubGiftSummary.available
                        ? i18n.t('hccenter.btn.gifts.redeem', 'Redeem gifts')
                        : i18n.t('hccenter.btn.gifts.view', 'View gifts')}
                </Button>
            </section>
            <footer>
                {@render heading(
                    i18n.t('hccenter.general.title', 'More HC Benefits:'),
                    0x4a8eb1,
                )}
                <p>
                    {i18n.t(
                        'catalog.hc.benefit_list',
                        '- More clothing and colours\n- Extra dances and chat styles\n- More wardrobe slots\n- Larger room layouts',
                    )}
                </p>
                <button
                    class="info-link"
                    type="button"
                    onclick={() => (help = 'benefits')}
                    >{i18n.t(
                        'hccenter.general.infolink',
                        'See all the benefits',
                    )}</button
                >
                <img
                    src={assets + 'hc_center_hc_center_illustration.png'}
                    width="200"
                    height="130"
                    alt=""
                />
            </footer>
        </div>
    </div>
</FloatingPanel>
{#if help}
    <AlertDialog
        appearance="simple"
        title={help === 'payday'
            ? i18n.t('hccenter.special.title', 'HC Payday')
            : i18n.t('generic.hccenter', 'HC Center')}
        message={help === 'payday' ? paydayInfo : benefits}
        onclose={() => (help = undefined)}
    />
{/if}

<style>
    .scroll {
        overflow: auto;
        height: 100%;
        margin-inline: 1px;
        background: #eae8df;
    }
    .center-body {
        position: relative;
        min-height: 559px;
        font:
            12px/1.15 Ubuntu,
            sans-serif;
        color: #111;
    }
    .center-body img {
        image-rendering: var(--ui-image-rendering);
    }
    .cover {
        height: 137px;
        position: relative;
    }
    .cover img {
        width: 100%;
        height: 137px;
    }
    .cover :global(.buy),
    .gifts :global(.gift-button) {
        position: absolute;
        height: 33px;
        color: white;
        font-weight: bold;
    }
    .cover :global(.buy) {
        left: 20px;
        bottom: 20px;
        padding-inline: 12px;
    }
    .avatar {
        position: absolute;
        right: 6px;
        top: 12px;
        z-index: 1;
        width: 100px;
        display: grid;
        justify-content: center;
        pointer-events: none;
    }
    .status {
        height: 75px;
        padding: 8px 100px 0 72px;
    }
    .payday,
    .gifts {
        position: relative;
        width: calc(100% - 46px);
        margin-left: 19px;
        border-radius: 4px;
        padding: 16px 18px;
        color: white;
    }
    .payday {
        height: 128px;
        background: #53a3cb;
    }
    .payday p {
        width: 170px;
    }
    .info-link {
        text-decoration: underline;
    }
    .payday .info-link,
    footer .info-link {
        position: absolute;
        bottom: 12px;
    }
    .postit {
        position: absolute;
        left: 217px;
        top: 204px;
        z-index: 1;
        width: 222px;
        height: 150px;
        padding: 17px 14px;
        background: url('/assets/flash/habboclub/hc_center_hc_postit_bg.png') no-repeat;
        color: #683203;
    }
    .payday-time {
        display: flex;
        gap: 12px;
        align-items: center;
        margin: 4px 0 0 -6px;
    }
    .gifts {
        height: 74px;
        margin-top: 6px;
        background: #54c32e;
    }
    .gifts p {
        width: 245px;
    }
    .gifts :global(.gift-button) {
        right: 25px;
        top: 21px;
        padding-inline: 10px;
    }
    footer {
        position: relative;
        height: 139px;
        padding: 7px 0 0 37px;
    }
    footer p {
        width: 195px;
        white-space: pre-line;
    }
    footer img {
        position: absolute;
        right: 2px;
        bottom: 0;
    }
    footer .info-link {
        bottom: 3px;
        color: #4a8eb1;
    }
    .help-button {
        position: absolute;
        right: 24px;
        width: 19px;
        height: 19px;
        color: white;
        font-weight: bold;
        border: 1px solid #111;
        border-radius: 4px;
        background: #236481;
    }
</style>
