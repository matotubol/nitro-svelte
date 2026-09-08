<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { skinTintMatrix } from '#base/theme/skins/surface';
    import { roomToolsLayout as layout } from '../roomToolsLayout.generated';

    type Props = {
        zoomLevel?: number;
        onZoomIn?: () => void;
        onZoomOut?: () => void;
        onSettings?: () => void;
        onChatHistory?: () => void;
        onShare?: () => void;
        onBack?: () => void;
        onHistory?: () => void;
        onForward?: () => void;
    };
    const {
        zoomLevel = 1,
        onZoomIn,
        onZoomOut,
        onSettings,
        onChatHistory,
        onShare,
        onBack,
        onHistory,
        onForward,
    }: Props = $props();
    let collapsed = $state(false);
    const tintId = $props.id();
    const artwork = (name: string) => `/assets/images/room-tools/${name}.png`;
    const rows = $derived([
        {
            name: 'settings',
            label: i18n.t('room.settings.button.text', 'Settings'),
            image: 'roomtools_gear',
            action: onSettings,
        },
        {
            name: 'chat-history',
            label: i18n.t('room.chathistory.button.text', 'Chat history'),
            image: 'roomtools_chat_history',
            action: onChatHistory,
        },
        {
            name: 'share',
            label: i18n.t('navigator.embed.caption', 'Room link'),
            image: 'navigation_icon_weblink',
            action: onShare,
        },
    ]);
    const height =
        layout.list.y +
        layout.zoom.height +
        layout.rows.button_settings.height +
        layout.rows.button_chat_history.height +
        layout.rows.button_share.height +
        layout.rows.cnt_history.height;
</script>

<svg class="pointer-events-none absolute size-0" aria-hidden="true">
    <defs
        ><filter id={tintId} color-interpolation-filters="sRGB"
            ><feColorMatrix type="matrix" values={skinTintMatrix('#44a88d')} /></filter
        ></defs
    >
</svg>
<aside
    aria-label={i18n.t('room.tools.title', 'Room tools')}
    class="pointer-events-auto relative overflow-hidden text-[11px] text-[#bbb] transition-[width] duration-[140ms] ease-[cubic-bezier(0.33,1,0.68,1)] motion-reduce:transition-none"
    style:width="{collapsed ? layout.sidebar.width : layout.width}px"
    style:height="{height}px"
>
    <div
        class="absolute inset-y-0 transition-transform duration-[140ms] ease-[cubic-bezier(0.33,1,0.68,1)] motion-reduce:transition-none"
        inert={collapsed}
        style:transform={collapsed
            ? `translateX(-${layout.width - layout.sidebar.width}px)`
            : 'translateX(0)'}
        style:left="{layout.background.x}px"
        style:width="{layout.background.width}px"
    >
        <Border variant={2} tint="#24231e" blend={0.8} class="h-full">
            <div
                class="absolute flex flex-col"
                style:left="{layout.list.x}px"
                style:top="{layout.list.y}px"
                style:width="{layout.list.width}px"
            >
                <div
                    class="relative shrink-0"
                    style:width="{layout.zoom.width}px"
                    style:height="{layout.zoom.height}px"
                >
                    <span
                        class="absolute top-1 left-[6px] leading-[14px] whitespace-nowrap text-[#ccc]"
                        >{i18n.t('room.zoom.text', 'Zoom level: %zoom_level%', {
                            zoom_level: String(zoomLevel),
                        })}</span
                    >
                    <div
                        class="absolute top-[26px] left-[3px] h-px w-[125px] bg-[#707070]/50"
                    ></div>
                    <RegionButton
                        class="absolute top-[3px] left-[87px] h-[19px] w-[18px]"
                        interaction="browse"
                        aria-label={i18n.t('room.zoom.zoom_in.tooltip', 'Zoom in')}
                        onclick={onZoomIn}
                        disabled={!onZoomIn}
                    >
                        <img
                            src={artwork('roomtools_zoom_in')}
                            alt=""
                            width="18"
                            height="18"
                            class="pixel-art"
                        />
                    </RegionButton>
                    <RegionButton
                        class="absolute top-[3px] left-[107px] h-[19px] w-[18px]"
                        interaction="browse"
                        aria-label={i18n.t('room.zoom.zoom_out.tooltip', 'Zoom out')}
                        onclick={onZoomOut}
                        disabled={!onZoomOut}
                    >
                        <img
                            src={artwork('roomtools_zoom_out')}
                            alt=""
                            width="18"
                            height="18"
                            class="pixel-art"
                        />
                    </RegionButton>
                </div>
                {#each rows as row (row.name)}
                    <RegionButton
                        class="h-[25px] w-[130px] shrink-0 text-left disabled:opacity-100"
                        interaction="browse"
                        onclick={row.action}
                        disabled={!row.action}
                        title={row.action
                            ? row.label
                            : `${row.label} — ${i18n.t('room.tools.unavailable', 'Not available yet')}`}
                    >
                        <img
                            class="pixel-art absolute top-0 left-[3px] h-[25px] w-[25px] object-none"
                            src={artwork(row.image)}
                            alt=""
                        />
                        <span
                            class="absolute top-[3px] left-[36px] leading-[14px] underline"
                            >{row.label}</span
                        >
                    </RegionButton>
                {/each}
                <div class="relative h-[43px] w-[115px]">
                    {#each [{ label: i18n.t('room.history.button.back.tooltip', 'Previous room'), action: onBack, x: 3, flip: false }, { label: i18n.t('room.history.button.forward.tooltip', 'Next room'), action: onForward, x: 74, flip: true }] as arrow (arrow.x)}
                        <RegionButton
                            class="absolute top-[5px] h-[31px] w-[34px]"
                            style="left: {arrow.x}px"
                            aria-label={arrow.label}
                            onclick={arrow.action}
                            disabled={!arrow.action}
                            interaction="browse"
                        >
                            <img
                                class="pixel-art absolute inset-0"
                                src={artwork(
                                    arrow.flip
                                        ? 'roomtools_history_forward_bg'
                                        : 'roomtools_history_back_bg',
                                )}
                                alt=""
                                width="34"
                                height="31"
                                style:filter="url(#{tintId})"
                            />
                            <img
                                src={artwork(
                                    arrow.flip
                                        ? 'roomtools_history_forward_icon'
                                        : 'roomtools_history_back_icon',
                                )}
                                alt=""
                                class="pixel-art absolute top-[11px] left-[15px]"
                                width="6"
                                height="11"
                            />
                        </RegionButton>
                    {/each}
                    <RegionButton
                        class="absolute top-0 left-[38px] h-[38px] w-[35px]"
                        aria-label={i18n.t(
                            'room.history.button.tooltip',
                            'Room history',
                        )}
                        onclick={onHistory}
                        disabled={!onHistory}
                        interaction="browse"
                    >
                        <img
                            class="pixel-art absolute top-px left-px"
                            src={artwork('roomtools_history_open_bg')}
                            alt=""
                            width="33"
                            height="35"
                            style:filter="url(#{tintId})"
                        />
                        <img
                            src={artwork('roomtools_history_open_icon')}
                            alt=""
                            class="pixel-art absolute top-[12px] left-[10px]"
                            width="17"
                            height="16"
                        />
                    </RegionButton>
                </div>
            </div>
        </Border>
    </div>
    <div class="absolute inset-y-0 left-0" style:width="{layout.sidebar.width}px">
        <Border variant={2} tint="#3b3933" class="h-full">
            <RegionButton
                class="size-full"
                aria-label={collapsed
                    ? i18n.t('room.tools.expand', 'Expand room tools')
                    : i18n.t('room.tools.collapse', 'Collapse room tools')}
                aria-expanded={!collapsed}
                onclick={() => (collapsed = !collapsed)}
                interaction="browse"
            >
                <img
                    src={artwork('roomtools_minimizebutton')}
                    alt=""
                    width="6"
                    height="8"
                    class="pixel-art absolute top-1/2 left-[9px] -translate-y-1/2"
                    class:rotate-180={collapsed}
                />
            </RegionButton>
        </Border>
    </div>
</aside>
