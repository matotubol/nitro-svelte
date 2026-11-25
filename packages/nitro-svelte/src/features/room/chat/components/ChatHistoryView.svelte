<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';
    import { tick, untrack } from 'svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { chat } from '../chat.state.svelte';
    import ChatBubble from './ChatBubble.svelte';
    import { chatHistoryTimestamp } from '../chatHistory';

    // ChatHistoryTray: 350px bubble column + 62px gutter + 1px, above the 50px toolbar.
    let viewport = $state<HTMLDivElement>();
    let content = $state<HTMLDivElement>();
    let contentWidth = $state(0);
    let followLatest = true;
    let savedScrollTop = 0;
    let openedBefore = false;

    $effect(() => {
        if (!chat.historyOpen) return;
        let active = true;
        tick()
            .then(() => {
                if (!active || !viewport) return;
                viewport.scrollTop =
                    openedBefore && !followLatest
                        ? savedScrollTop
                        : viewport.scrollHeight;
                viewport.focus({ preventScroll: true });
                openedBefore = true;
            })
            .catch(error => NitroLogger.error('Could not open chat history', error));
        return () => {
            active = false;
        };
    });

    $effect(() => {
        const latest = chat.historyEntries.at(-1)?.id;
        if (!chat.historyOpen || latest === undefined) return;
        let active = true;
        const shouldFollow = untrack(() => followLatest);
        tick()
            .then(() => {
                if (active && shouldFollow && viewport)
                    viewport.scrollTop = viewport.scrollHeight;
            })
            .catch(error => NitroLogger.error('Could not scroll chat history', error));
        return () => {
            active = false;
        };
    });

    $effect(() => {
        if (!content || !viewport) return;
        const target = viewport;
        const observer = new ResizeObserver(() => {
            if (followLatest) target.scrollTop = target.scrollHeight;
        });
        observer.observe(content);
        return () => observer.disconnect();
    });

    function rememberScroll() {
        if (!viewport) return;
        savedScrollTop = viewport.scrollTop;
        followLatest =
            viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 24;
    }
</script>

<aside
    aria-label={i18n.t('room.chathistory.button.text', 'Chat history')}
    aria-hidden={!chat.historyOpen}
    inert={!chat.historyOpen}
    class="pointer-events-auto absolute top-0 bottom-[50px] left-0 z-30 transition-transform duration-[140ms] ease-[cubic-bezier(0.33,1,0.68,1)] motion-reduce:transition-none"
    style:width="min(413px, calc(100vw - 48px))"
    style:transform={chat.historyOpen
        ? 'translateX(0)'
        : 'translateX(calc(-100% - 48px))'}
>
    <div class="absolute inset-0 bg-[#24231e]/[0.635]">
        {#if chat.historyOpen}
            <ScrollArea
                bind:ref={viewport}
                variant="illuminaDark"
                class="h-full py-3"
                style="--chat-bubble-width: 350px; --chat-font-scale: {chat.fontScale}"
                aria-label={i18n.t('room.chathistory.button.text', 'Chat history')}
                onscroll={rememberScroll}
                onkeydown={event => {
                    if (event.key === 'Escape') {
                        event.stopPropagation();
                        chat.closeHistory();
                    }
                }}
            >
                <div
                    bind:this={content}
                    bind:clientWidth={contentWidth}
                    class="flex min-h-full flex-col gap-2"
                    role="log"
                    aria-live="off"
                >
                    {#each chat.historyEntries as item (item.id)}
                        <div class="grid grid-cols-[62px_minmax(0,1fr)] items-start">
                            <time
                                class="pt-[3px] pl-[3px] font-[UbuntuItalics] text-[12px] leading-[18px] text-[#a0a0a0] tabular-nums"
                                datetime={new Date(item.timestamp).toISOString()}
                            >
                                <FlashLabel
                                    text={chatHistoryTimestamp(item.timestamp)}
                                    textStyle="u_italic"
                                    onloadfont={loadFlashFont}
                                    color={0xa0a0a0}
                                    truncate
                                />
                            </time>
                            {#if item.type === 'message'}
                                <ChatBubble
                                    entry={item.entry}
                                    maxWidth={contentWidth
                                        ? Math.min(350, contentWidth - 62)
                                        : 350}
                                    fontScale={chat.fontScale}
                                    history
                                />
                            {:else}
                                <div
                                    class="flex min-w-0 items-center gap-1 py-1 font-[Ubuntu] text-xs text-[#ff0000]"
                                >
                                    <img
                                        src="/assets/images/chat-history/room_change.png"
                                        class="pixel-art shrink-0"
                                        alt=""
                                    />
                                    <FlashLabel
                                        text={item.name}
                                        textStyle="u_regular"
                                        onloadfont={loadFlashFont}
                                        color={0xff0000}
                                        class="min-w-0 flex-1"
                                        wrap={15}
                                    />
                                </div>
                            {/if}
                        </div>
                    {:else}
                        <p class="p-4 text-center text-xs text-[#ccc]">
                            {i18n.t(
                                'chat.history.empty',
                                'Messages from this room will appear here.',
                            )}
                        </p>
                    {/each}
                </div>
            </ScrollArea>
        {/if}
    </div>
    <div
        class="pixel-art absolute inset-y-0 left-full w-[33px] bg-repeat-y"
        style:background-image="url('/assets/images/chat-history/tray_bar.png')"
    ></div>
    <RegionButton
        class="absolute bottom-[102px] h-[63px] w-[15px]"
        style="left: calc(100% + 33px)"
        aria-label={i18n.t('chat.history.close', 'Close chat history')}
        onclick={() => chat.closeHistory()}
    >
        <img
            src="/assets/images/chat-history/tray_handle_close.png"
            alt=""
            width="15"
            height="63"
            class="pixel-art"
        />
    </RegionButton>
</aside>
