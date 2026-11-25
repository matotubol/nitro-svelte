<script lang="ts">
    import { NitroLogger, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

    import { room } from '#base/features/room/room.state.svelte';
    import { onStageEvent } from '#base/runtime/stage/stageEvents.svelte';

    import type { BubbleElements } from '../ChatBubbleFlow';
    import { ChatBubbleFlow } from '../ChatBubbleFlow';
    import { CHAT_COLLISION_INSETS } from '../chatCollisionStyles';
    import { chatStyleFor } from '../chatStyles';
    import type { ChatEntry } from '../chat.state.svelte';
    import { chat } from '../chat.state.svelte';
    import ChatBubble from './ChatBubble.svelte';

    /** `pointerXMargins` — identical across every shipped style, so it is a constant. */
    const POINTER_MARGINS = [28, 15] as const;
    /** `PooledChatBubble.MAX_HEIGHT`, scaled with the text size. */
    const MAX_BUBBLE_HEIGHT = 108;

    let host = $state<HTMLDivElement>();
    /** Which lines are mounted. Only ever replaced wholesale, and only on add/recycle. */
    let live = $state.raw<readonly ChatEntry[]>([]);

    // Plain fields: the frame callback reads them, and `mounted` mirrors `live` so the
    // entry effect never reads what it writes (CONTRIBUTION.md, Lifetime and ownership).
    let flow: ChatBubbleFlow | undefined;
    let mounted: ChatEntry[] = [];
    let lastSeenId = 0;
    let viewport = { width: 0, height: 0 };
    let viewportWidth = $state(0);
    let remeasure = false;
    /** Cached like `viewport`: the frame pass reads it and must touch no reactive state. */
    let fontScale = 1;
    const settings = $derived(
        room.id === undefined ? undefined : chat.roomSettings[room.id],
    );
    const bubbleWidth = $derived([2000, 350, 240][settings?.bubbleSize ?? 1] ?? 350);
    let flowSettings = { mode: 0, scrollUpFrequency: 1 };

    $effect(() => {
        flowSettings = {
            mode: settings?.mode ?? 0,
            scrollUpFrequency: settings?.scrollUpFrequency ?? 1,
        };
        flow?.configure(flowSettings);
        // Width changes wrap the text before the next frame's cached measurement.
        void bubbleWidth;
        remeasure = true;
    });

    // Stable identities: Svelte hands props through getters, so an inline arrow would be
    // a fresh function on every read and the child could not register exactly once.
    const onattach = (entry: ChatEntry, elements: BubbleElements): void =>
        flow?.add({
            id: entry.id,
            objectId: entry.objectId,
            location: entry.location,
            pointerMargins: POINTER_MARGINS,
            elements,
            insets: CHAT_COLLISION_INSETS[entry.styleId],
            system: chatStyleFor(entry.styleId).system,
        });

    const ondetach = (entry: ChatEntry): void => flow?.remove(entry.id);
    const onresize = () => {
        remeasure = true;
    };

    // One flow per room visit. The stage is captured here rather than read inside the
    // anchors, so the frame pass touches no reactive state at all.
    $effect(() => {
        const stage = room.stage;

        if (!stage) return;

        const created = new ChatBubbleFlow(
            {
                tileScreenX: location =>
                    stage.disposed
                        ? undefined
                        : stage.camera.tileToScreen(location.x, location.y, location.z)
                              .x,
                // fresh handle every frame: a handle dies with its object
                speakerScreenX: objectId =>
                    stage.disposed
                        ? undefined
                        : stage.objects
                              .get(RoomObjectCategoryEnum.Unit, objectId)
                              ?.screenLocation()?.x,
            },
            ids => {
                // the only $state write in the layer, and it fires when a line leaves the
                // top — never per frame
                const gone = new Set(ids);

                mounted = mounted.filter(entry => !gone.has(entry.id));
                live = mounted;
            },
        );

        created.resize(viewport.width, viewport.height);
        created.remeasure(fontScale);
        created.configure(flowSettings);

        flow = created;

        return () => {
            created.dispose();

            flow = undefined;
        };
    });

    // New lines only: the transcript is capped, so re-reading it whole would re-mount
    // everything the moment the oldest entry falls off the end.
    $effect(() => {
        const entries = chat.entries;

        if (!entries.length) {
            lastSeenId = 0;
            mounted = [];
            live = mounted;

            flow?.clear();

            return;
        }

        const fresh = entries.filter(entry => entry.id > lastSeenId);

        if (!fresh.length) return;

        lastSeenId = fresh[fresh.length - 1].id;
        mounted = [...mounted, ...fresh];
        live = mounted;
    });

    // A line is measured once at insert, and a bubble is often the first thing to ask for
    // Ubuntu — so measuring against the fallback font is a real race, not a rare one.
    $effect(() => {
        if (document.fonts?.status === 'loaded') return;

        let cancelled = false;

        document.fonts?.ready
            .then(() => {
                if (!cancelled) remeasure = true;
            })
            .catch(err => NitroLogger.warn('Font readiness never settled', err));

        return () => (cancelled = true);
    });

    // Text size changes the measured body and pointer geometry.
    $effect(() => {
        fontScale = chat.fontScale;

        remeasure = true;
    });

    // Cached rather than read per frame: offsetWidth inside the frame pass would force a
    // layout flush on every line, every frame.
    $effect(() => {
        const element = host;

        if (!element) return;

        const observer = new ResizeObserver(entries => {
            const rect = entries[0]?.contentRect;

            if (!rect) return;

            viewport = { width: rect.width, height: rect.height };
            viewportWidth = rect.width;

            flow?.resize(rect.width, rect.height);
        });

        observer.observe(element);

        return () => observer.disconnect();
    });

    onStageEvent('frame', () => {
        if (remeasure) {
            remeasure = false;

            flow?.remeasure(fontScale);
        }

        flow?.update(performance.now());
    });
</script>

<!--
    The band is the whole view, not a strip: lines are born a quarter of the way down and
    scroll out of the top, so anything shorter clips them the moment they enter.
-->
<div
    bind:this={host}
    class="nitro-chat-bubbles"
    style:--chat-bubble-width="{bubbleWidth}px"
    style:--chat-font-scale={chat.fontScale}
    style:--chat-bubble-max-h="{MAX_BUBBLE_HEIGHT * chat.fontScale}px"
>
    {#each live as entry (entry.id)}
        <ChatBubble
            {entry}
            maxWidth={Math.min(bubbleWidth, viewportWidth || bubbleWidth)}
            fontScale={chat.fontScale}
            {onresize}
            {onattach}
            {ondetach}
        />
    {/each}
</div>

<style>
    .nitro-chat-bubbles {
        position: absolute;
        inset: 0;
        z-index: 10;
        overflow: hidden;
        pointer-events: none;
    }
</style>
