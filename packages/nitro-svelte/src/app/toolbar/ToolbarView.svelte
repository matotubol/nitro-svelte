<script lang="ts">
    import type { Snippet } from 'svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { chatDock, TOOLBAR_LAYOUT } from './toolbarLayout';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import { room } from '#base/features/room/api';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { onDismiss } from '#base/lib/onDismiss.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';

    import FriendBarNotice from './FriendBarNotice.svelte';
    import FriendBarView from './FriendBarView.svelte';
    import { friendBar } from './friendBar.state.svelte';
    import ToolbarIcon from './ToolbarIcon.svelte';
    import ToolbarMeMenu from './ToolbarMeMenu.svelte';
    import ToolbarProgressionMenu from './ToolbarProgressionMenu.svelte';
    import { toolbar } from './toolbar.state.svelte';

    const { chat }: { chat?: Snippet } = $props();
    let viewportWidth = $state(0);
    let leftWidth = $state(0);
    let rightWidth = $state(0);
    let friendToolsWidth = $state(0);
    const dock = $derived(chatDock(viewportWidth, leftWidth, rightWidth));

    const MENU_IDS = {
        me: 'toolbar-menu-me',
        progression: 'toolbar-menu-progression',
    } as const;

    let menuElement = $state<HTMLElement>();
    let meTrigger = $state<HTMLElement>();
    let progressionTrigger = $state<HTMLElement>();

    const openTrigger = $derived(
        toolbar.openMenu === 'me' ? meTrigger : progressionTrigger,
    );

    // Outside-press and Escape both close; Escape also hands focus back to the
    // trigger, so keyboard users are not dropped at the top of the document.
    // (nitro-react creates refs for exactly this and then never reads them, so its
    // menus only close by pressing the same icon again.)
    onDismiss(
        () => toolbar.openMenu !== null,
        () => [menuElement, openTrigger],
        reason => {
            const trigger = openTrigger;

            toolbar.closeMenu();

            if (reason === 'escape') trigger?.focus();
        },
    );
</script>

<FriendBarNotice />

{#if toolbar.openMenu === 'me'}
    <ToolbarMeMenu id={MENU_IDS.me} bind:ref={menuElement} />
{:else if toolbar.openMenu === 'progression'}
    <ToolbarProgressionMenu id={MENU_IDS.progression} bind:ref={menuElement} />
{/if}

<div
    class="pointer-events-none absolute inset-x-0 bottom-0 z-20"
    bind:clientWidth={viewportWidth}
    style:--toolbar-background-height="{TOOLBAR_LAYOUT.backgroundHeight}px"
    style:--toolbar-icon-width="{TOOLBAR_LAYOUT.iconWidth}px"
    style:--toolbar-icons-height="{TOOLBAR_LAYOUT.iconsHeight}px"
    style:--toolbar-gap="{TOOLBAR_LAYOUT.iconGap}px"
>
    <div
        class="pointer-events-auto absolute -right-[10px] -bottom-[3px] -left-[10px] h-(--toolbar-background-height)"
    >
        <Border variant={9} tint="#686661" class="size-full" />
    </div>
    {#if chat}
        <div
            class="absolute z-10"
            style:left="{dock.left}px"
            style:bottom="{dock.bottom}px"
            style:width="{dock.width}px"
        >
            {@render chat()}
        </div>
    {/if}
    <div class="nitro-toolbar">
        <div class="toolbar-left" bind:clientWidth={leftWidth}>
            <button
                type="button"
                class="toolbar-collapse"
                class:active={toolbar.isCollapsed('left')}
                aria-label={i18n.t('toolbar.collapse.left', 'Collapse left icons')}
                aria-expanded={!toolbar.isCollapsed('left')}
                onclick={() => toolbar.toggleSide('left')}
            ></button>

            <div
                class="toolbar-collapsible"
                data-collapsed={toolbar.isCollapsed('left')}
                inert={toolbar.isCollapsed('left')}
            >
                <div class="toolbar-group">
                    <ToolbarIcon
                        icon="icon-habbo"
                        label={i18n.t('landing.view.title', 'Hotel view')}
                        onclick={() => room.leave()}
                    />
                    <ToolbarIcon
                        icon="icon-rooms"
                        label={i18n.t('navigator.title', 'Navigator')}
                        onclick={() => windows.toggle('navigator')}
                    />
                    <ToolbarIcon
                        icon="icon-progression"
                        label={i18n.t('widget.progmenu.title', 'Progress')}
                        expanded={toolbar.isMenuOpen('progression')}
                        controls={MENU_IDS.progression}
                        bind:ref={progressionTrigger}
                        onclick={() => toolbar.toggleMenu('progression')}
                    />
                </div>
            </div>

            <div class="toolbar-group">
                <ToolbarIcon
                    icon="icon-catalog"
                    label={i18n.t('catalog.title', 'Shop')}
                    onclick={() => windows.toggle('catalog')}
                />
                <ToolbarIcon icon="icon-builders-club" />
                <ToolbarIcon
                    icon="icon-inventory"
                    label={i18n.t('inventory.title', 'Inventory')}
                    onclick={() => windows.toggle('inventory')}
                />
                <ToolbarIcon
                    icon="icon-me-circle"
                    label={i18n.t('widget.memenu.title', 'Me')}
                    expanded={toolbar.isMenuOpen('me')}
                    controls={MENU_IDS.me}
                    bind:ref={meTrigger}
                    onclick={() => toolbar.toggleMenu('me')}
                >
                    <AvatarImage
                        figure={user.figure}
                        gender={user.gender}
                        direction={3}
                        crop="face"
                    />
                </ToolbarIcon>
                <ToolbarIcon
                    icon="icon-wired"
                    label={i18n.t('wired.title', 'Wired')}
                    onclick={() => windows.toggle('wired')}
                >
                    <!-- a wired program changed while the band was shut -->
                    {#if windows.hasBadge('wired') && !windows.isVisible('wired')}
                        <span class="toolbar-news"></span>
                    {/if}
                </ToolbarIcon>
                <ToolbarIcon icon="icon-camera" />
            </div>
        </div>

        <div class="toolbar-right" bind:clientWidth={rightWidth}>
            <div class="toolbar-group shrink-0" bind:clientWidth={friendToolsWidth}>
                <ToolbarIcon icon="icon-friendall" />
                <ToolbarIcon icon="icon-friendsearch" />
            </div>
            <div
                class="toolbar-collapsible toolbar-friends-collapsible"
                data-collapsed={toolbar.isCollapsed('right')}
                inert={toolbar.isCollapsed('right')}
            >
                <div class="toolbar-group">
                    <FriendBarView
                        availableWidth={Math.max(
                            0,
                            viewportWidth - leftWidth - friendToolsWidth - 40,
                        )}
                    />
                </div>
            </div>
            <button
                type="button"
                class="toolbar-collapse"
                class:active={toolbar.isCollapsed('right')}
                aria-label={i18n.t('toolbar.collapse.right', 'Collapse friend tabs')}
                aria-expanded={!toolbar.isCollapsed('right')}
                onclick={() => {
                    toolbar.toggleSide('right');
                    friendBar.close();
                }}
            ></button>
        </div>
    </div>
</div>

<style>
    .toolbar-news {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 8px;
        height: 8px;
        border: 1px solid rgb(0 0 0 / 0.5);
        border-radius: 4px;
        background: #fba800;
    }

    .nitro-toolbar {
        position: absolute;
        bottom: 0;
        left: 0;
        z-index: 1;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        width: 100%;
        height: var(--toolbar-icons-height);
        pointer-events: auto;
    }

    .toolbar-left,
    .toolbar-right {
        display: flex;
        align-items: flex-start;
        border-color: var(--color-neutral-600);
    }

    .toolbar-left {
        flex-shrink: 0;
        padding-top: 1px;
        border-right: 1px solid var(--color-neutral-600);
        padding-right: var(--toolbar-gap);
    }

    .toolbar-right {
        padding-top: 1px;
        border-left: 1px solid var(--color-neutral-600);
        padding-left: var(--toolbar-gap);
    }

    .toolbar-group {
        display: flex;
        align-items: flex-start;
        gap: var(--toolbar-gap);
    }

    /*
        Collapse animates a grid track from 1fr to 0fr. The group's width is never
        named, so adding or removing an icon needs no new constant — nitro-react
        hardcodes every collapsible icon's pixel width a second time as a negative
        margin (.icon-habbo -28px, .icon-rooms -44px, .icon-progression -32px),
        which silently rots the moment an icon changes size.
    */
    .toolbar-collapsible {
        display: grid;
        grid-template-columns: 1fr;
        /* the group's own trailing gap collapses with it, leaving no dead space */
        margin-right: var(--toolbar-gap);
        transition:
            grid-template-columns 180ms ease-out,
            margin-right 180ms ease-out,
            opacity 120ms ease-out;
    }

    .toolbar-collapsible > .toolbar-group {
        min-width: 0;
        overflow: hidden;
    }

    .toolbar-collapsible[data-collapsed='true'] {
        grid-template-columns: 0fr;
        margin-right: 0;
        opacity: 0;
        pointer-events: none;
    }

    /* Clip the sliding track horizontally while allowing expanded tabs above it. */
    .toolbar-friends-collapsible > .toolbar-group {
        overflow: visible;
        clip-path: inset(-300px 0 -20px 0);
    }

    .toolbar-collapse {
        position: relative;
        z-index: 10;
        width: 15px;
        height: 43px;
        padding: 0;
        border: 0;
        background-color: transparent;
        background-repeat: no-repeat;
        background-position: center;
        cursor: pointer;
        image-rendering: pixelated;
    }

    .toolbar-collapse:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: 2px;
    }

    .toolbar-left .toolbar-collapse {
        margin-right: 4px;
        background-image: url('/assets/flash/toolbar/collapse_left.png');
    }

    .toolbar-left .toolbar-collapse.active {
        background-image: url('/assets/flash/toolbar/collapse_left_active.png');
    }

    .toolbar-right .toolbar-collapse {
        background-image: url('/assets/flash/toolbar/collapse_right.png');
    }

    .toolbar-right .toolbar-collapse.active {
        background-image: url('/assets/flash/toolbar/collapse_right_active.png');
    }

    /*
        The me button is the one icon whose sprite is an overlay: the avatar face is
        rendered underneath and the ring is drawn on top of it. Reached with :global
        because both the button and the avatar are rendered by child components.
    */
    .nitro-toolbar :global(.icon-me-circle) {
        position: relative;
        width: 45px;
        height: 45px;
        overflow: hidden;
        border-radius: 9999px;
        background-color: #262016;
        filter: none;
    }

    .nitro-toolbar :global(.icon-me-circle::after) {
        content: '';
        position: absolute;
        inset: 0;
        background-image: url('/assets/flash/toolbar/icons/me_circle.png');
        pointer-events: none;
    }

    /* the face viewport is 50x50, centred in the 45px ring */
    .nitro-toolbar :global(.icon-me-circle .avatar-image) {
        position: absolute;
        top: -2.5px;
        left: -2.5px;
        clip-path: circle(20px at 25px 25px);
    }
</style>
