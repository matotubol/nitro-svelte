<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import type { Snippet } from 'svelte';
    import { NoobnessLevelEnum } from '@nitrodevco/nitro-api';
    import { visitHomeRoom } from '#base/features/navigator/api';
    import { room } from '#base/features/room/api';
    import { inventoryUnseenCount } from '#base/features/inventory/api';
    import UnseenCount from '#base/ui/surfaces/UnseenCount.svelte';
    import { toolbarMotion } from '#base/runtime/windows/toolbarMotion';
    import { user } from '#base/features/user/api';
    import { hasWiredToolbarButton } from '#base/features/wired/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FriendBarNotice from './FriendBarNotice.svelte';
    import FriendBarView from './FriendBarView.svelte';
    import { friendBar } from './friendBar.state.svelte';
    import ToolbarCollapse from './ToolbarCollapse.svelte';
    import ToolbarIcon from './ToolbarIcon.svelte';
    import ToolbarMeMenu from './ToolbarMeMenu.svelte';
    import ToolbarProgressionMenu from './ToolbarProgressionMenu.svelte';
    import { toolbar } from './toolbar.state.svelte';
    import { arrangeToolbar, chatDock, type ToolbarIconId } from './toolbarLayout';
    import { barLayout, friendTools } from './toolbarLayout.generated';

    const { chat }: { chat?: Snippet } = $props();
    const pressedFilter = $props.id();
    const unseen = $derived(inventoryUnseenCount());
    let viewportWidth = $state(0);
    let stripWidth = $state(0);
    let rightClearance = $state(0);
    let leftClearance = $state(0);
    const leftCollapsed = $derived(toolbar.isCollapsed('left'));
    const rightCollapsed = $derived(toolbar.isCollapsed('right'));
    const mode = $derived(
        !room.isInRoom
            ? 'VISIBLE_HOTEL'
            : room.isNoobLobby &&
                config.getBoolean('nux.lobbies.enabled') &&
                user.noobnessLevel === NoobnessLevelEnum.RealNoob
              ? 'VISIBLE_NOOB'
              : 'VISIBLE_ROOM',
    );
    const arrangement = $derived(
        arrangeToolbar(mode, leftCollapsed, {
            builder: config.getBoolean('builders.club.enabled'),
            games: config.getBoolean('games_icon_enabled'),
            stories: config.getBoolean('toolbar.stories.enabled'),
            camera:
                config.getString('camera.launch.ui.position') === 'bottom-icons' &&
                user.hasPerk('CAMERA'),
            wired: config.getBoolean('wired.menu.enabled') && hasWiredToolbarButton(),
        }),
    );
    const dock = $derived(chatDock(viewportWidth, leftClearance, rightClearance));
    const actions: Partial<Record<ToolbarIconId, () => void>> = {
        HOME: visitHomeRoom,
        RECEPTION: () => room.leave(),
        NAVIGATOR: () => windows.toggle('navigator'),
        PROGRESSION: () => toolbar.toggleMenu('progression'),
        CATALOGUE: () => windows.toggle('catalog'),
        INVENTORY: () => windows.toggle('inventory'),
        MEMENU: () => toolbar.toggleMenu('me'),
        WIRED_MENU: () => windows.toggle('wired'),
    };
    const accessibleNames: Record<ToolbarIconId, string> = {
        HOME: 'Home room',
        RECEPTION: 'Hotel view',
        NAVIGATOR: 'Rooms',
        PROGRESSION: 'Progression',
        CATALOGUE: 'Shop',
        INVENTORY: 'My stuff',
        MEMENU: 'Me',
        WIRED_MENU: 'Wired',
        BUILDER: 'BC Warehouse',
        CAMERA: 'Habbo Camera',
        GAMES: 'Games',
        STORIES: 'Stories',
    };
    function activate(id: ToolbarIconId) {
        if (id !== 'MEMENU' && id !== 'PROGRESSION' && id !== 'CAMERA')
            toolbar.closeMenu();
        actions[id]?.();
    }
</script>

<FriendBarNotice />
<div
    class="toolbar"
    bind:clientWidth={viewportWidth}
    style:--toolbar-pressed-filter={'url(#' + pressedFilter + ')'}
>
    <svg aria-hidden="true" class="pointer-events-none absolute size-0"
        ><defs>
            <filter id={pressedFilter} color-interpolation-filters="sRGB">
                <feColorMatrix
                    type="matrix"
                    values="1 0 0 0 0  0 .7 0 0 0  0 0 .7 0 0  0 0 0 .7 0"
                />
            </filter>
        </defs></svg
    >
    <div class="backdrop" style:height={barLayout.background.height + 'px'}>
        <Border
            variant={barLayout.background.style}
            tint={barLayout.background.color}
            class="size-full"
        />
    </div>
    <div
        class="left-bar"
        style:height={barLayout.height + 'px'}
        style:width={arrangement.windowWidth + 'px'}
    >
        <span
            class="pointer-events-none"
            style={regionStyle(barLayout.leftArrow, barLayout.leftArrowFrame)}
        >
            <Border variant={2} tint="#3b3933" class="size-full" />
        </span>
        <div
            class="pointer-events-auto absolute left-0"
            style:top={barLayout.leftArrow.y + 'px'}
        >
            <ToolbarCollapse
                side="left"
                collapsed={leftCollapsed}
                label={leftCollapsed ? 'Expand toolbar' : 'Collapse toolbar'}
                onclick={() => toolbar.toggleSide('left')}
            />
        </div>
        {#each arrangement.slots as { icon, x, shown } (icon.id)}
            {@const menu =
                icon.id === 'MEMENU'
                    ? 'me'
                    : icon.id === 'PROGRESSION'
                      ? 'progression'
                      : undefined}
            <div
                class="slot"
                class:concealed={!shown}
                inert={!shown}
                style:left={x + 'px'}
                style:top={icon.y + 'px'}
                data-toolbar-icon={icon.id}
                use:toolbarMotion={icon.id}
            >
                <ToolbarIcon
                    {icon}
                    {shown}
                    label={accessibleNames[icon.id]}
                    expanded={menu ? toolbar.isMenuOpen(menu) : undefined}
                    controls={menu ? 'toolbar-menu-' + menu : undefined}
                    onclick={() => activate(icon.id)}
                >
                    {#snippet avatar()}
                        <AvatarImage
                            figure={user.figure}
                            gender={user.gender}
                            direction={3}
                            crop="face"
                        />
                    {/snippet}
                </ToolbarIcon>
                {#if icon.id === 'INVENTORY' && unseen}
                    <span class="pointer-events-none absolute -top-1 -right-1"
                        ><UnseenCount count={unseen} onloadfont={loadFlashFont} /></span
                    >
                {/if}
            </div>
        {/each}
        <span
            class="divider"
            style:left={arrangement.dividerX + 'px'}
            style:top={barLayout.divider.y + 'px'}
            style:height={barLayout.divider.height + 'px'}
        ></span>
        <span
            class="clearance"
            bind:clientWidth={leftClearance}
            style:width={arrangement.chatClearance + 'px'}
        ></span>
    </div>

    <div
        class="right-bar"
        bind:clientWidth={rightClearance}
        style:width={(rightCollapsed ? barLayout.friendTools.width : stripWidth) + 'px'}
        style:height={barLayout.friendHeight + 'px'}
    >
        <div class="friend-strip" bind:clientWidth={stripWidth}>
            <div
                class="friend-tools"
                style:width={barLayout.friendTools.width + 'px'}
                style:height={barLayout.friendTools.height + 'px'}
                style:top={barLayout.friendTools.y + 'px'}
            >
                {#if !rightCollapsed}
                    <span
                        class="divider"
                        style:left="1px"
                        style:top={barLayout.friendDivider.y + 'px'}
                        style:height={barLayout.friendDivider.height + 'px'}
                    ></span>
                {/if}
                {#each Object.entries(friendTools) as [id, icon] (id)}
                    <div
                        class="absolute"
                        style:left={icon.x + 'px'}
                        style:top={icon.y + 'px'}
                        data-toolbar-icon={id}
                    >
                        <ToolbarIcon {icon} label={i18n.t(icon.tooltip)} />
                    </div>
                {/each}
                {#if rightCollapsed}
                    <div
                        style={regionStyle(
                            barLayout.friendTools,
                            barLayout.friendExpand,
                        )}
                    >
                        <ToolbarCollapse
                            side="right"
                            collapsed
                            label="Expand friend bar"
                            onclick={() => toolbar.toggleSide('right')}
                        />
                    </div>
                {/if}
            </div>
            <div inert={rightCollapsed}>
                <FriendBarView
                    availableWidth={Math.max(
                        0,
                        viewportWidth - arrangement.windowWidth,
                    )}
                />
            </div>
            <div
                inert={rightCollapsed}
                style:margin-top={barLayout.friendCollapse.y + 'px'}
            >
                <ToolbarCollapse
                    side="right"
                    collapsed={false}
                    label="Collapse friend bar"
                    onclick={() => {
                        friendBar.close();
                        toolbar.toggleSide('right');
                    }}
                />
            </div>
        </div>
    </div>
    {#if chat}
        <div
            class="absolute z-10"
            style:left={dock.left + 'px'}
            style:bottom={dock.bottom + 'px'}
            style:width={dock.width + 'px'}
        >
            {@render chat()}
        </div>
    {/if}
</div>
{#if toolbar.openMenu === 'me'}
    <ToolbarMeMenu id="toolbar-menu-me" />
{:else if toolbar.openMenu === 'progression' && room.isInRoom}
    <ToolbarProgressionMenu id="toolbar-menu-progression" />
{/if}

<style>
    .toolbar {
        position: absolute;
        inset: auto 0 0;
        z-index: 20;
        pointer-events: none;
        --bar-motion: 140ms cubic-bezier(0.333333, 1, 0.666667, 1);
    }
    .backdrop {
        position: absolute;
        inset: auto -10px -3px;
        pointer-events: auto;
    }
    .left-bar {
        position: absolute;
        bottom: 0;
        left: 0;
        overflow-x: clip;
        transition: width var(--bar-motion);
    }
    .slot {
        position: absolute;
        pointer-events: auto;
        transition:
            left var(--bar-motion),
            opacity var(--bar-motion);
    }
    .concealed {
        opacity: 0;
        pointer-events: none;
    }
    .divider {
        position: absolute;
        width: 1px;
        background: url('/assets/flash/toolbar/divider.png');
        transition: left var(--bar-motion);
    }
    .clearance {
        display: block;
        height: 0;
        transition: width var(--bar-motion);
    }
    .right-bar {
        position: absolute;
        right: 0;
        bottom: 1px;
        transition: width var(--bar-motion);
    }
    .friend-strip {
        display: flex;
        width: max-content;
        align-items: flex-start;
        pointer-events: auto;
    }
    .friend-tools {
        position: relative;
        flex: none;
    }
</style>
