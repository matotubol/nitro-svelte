<script lang="ts">
    import { onMount } from 'svelte';
    import { AvatarGenderType, RoomObjectUserType } from '@nitrodevco/nitro-api';
    import ChatBubble from '../../src/features/room/chat/components/ChatBubble.svelte';
    import {
        ChatBubbleFlow,
        type BubbleElements,
    } from '../../src/features/room/chat/ChatBubbleFlow';
    import { CHAT_COLLISION_INSETS } from '../../src/features/room/chat/chatCollisionStyles';
    import { chatStyleFor } from '../../src/features/room/chat/chatStyles';
    import type { ChatEntry } from '../../src/features/room/chat/chat.state.svelte';
    import ToolbarView from '../../src/app/toolbar/ToolbarView.svelte';
    import { ChatInput } from '../../src/features/room';

    let entries = $state.raw<ChatEntry[]>([]);
    let pan = $state(0);
    let walked = $state(0);
    let mode = $state(0);
    let width = $state(0);
    let height = $state(0);
    let text = $state('Hello!');
    let style = $state(0);
    let id = 0;
    const flow = new ChatBubbleFlow(
        {
            tileScreenX: location => location.x + pan,
            speakerScreenX: objectId => [200, 420, 800][objectId] + pan + walked,
        },
        ids => {
            entries = entries.filter(entry => !ids.includes(entry.id));
        },
    );
    const attach = (entry: ChatEntry, elements: BubbleElements) =>
        flow.add({
            id: entry.id,
            objectId: entry.objectId,
            location: entry.location,
            elements,
            pointerMargins: [28, 15],
            insets: CHAT_COLLISION_INSETS[entry.styleId],
            system: chatStyleFor(entry.styleId).system,
        });
    const detach = (entry: ChatEntry) => flow.remove(entry.id);
    function say(speaker: number, message = text) {
        entries = [
            ...entries,
            {
                id: ++id,
                objectId: speaker,
                location: { x: [200, 420, 800][speaker], y: 0, z: 0 },
                name: ['Alice', 'Bob', 'Cara'][speaker],
                figure: '',
                gender: AvatarGenderType.Unisex,
                userType: RoomObjectUserType.User,
                text: message,
                kind: 'talk',
                styleId: style,
            },
        ];
    }
    $effect(() => {
        flow.resize(width, height);
    });
    $effect(() => {
        flow.configure({ mode, scrollUpFrequency: 1 });
    });
    onMount(() => {
        let frame: number;
        const update = (now: number) => {
            flow.update(now);
            frame = requestAnimationFrame(update);
        };
        frame = requestAnimationFrame(update);
        return () => {
            cancelAnimationFrame(frame);
            flow.dispose();
        };
    });
</script>

<div class="fixed inset-0 flex flex-col overflow-hidden">
    <div class="flex shrink-0 flex-wrap items-center gap-3 bg-white p-3 text-black">
        <input aria-label="Message" bind:value={text} class="border px-2" />
        <button onclick={() => say(0)}>Alice</button>
        <button onclick={() => say(1)}>Bob</button>
        <button onclick={() => say(2)}>Cara</button>
        <button
            onclick={() => {
                say(0, 'One');
                say(0, 'Two');
                say(0, 'Three');
            }}>Burst</button
        >
        <button
            onclick={() => {
                say(0);
                say(2);
            }}>Distant speakers</button
        >
        <button
            onclick={() => {
                flow.clear();
                entries = [];
            }}>Clear</button
        >
        <button onclick={() => (pan += 50)}>Pan +50</button>
        <button onclick={() => (walked += 40)}>Walk +40</button>
        <label
            >Mode <select bind:value={mode}
                ><option value={0}>Free flow</option><option value={1}
                    >Line by line</option
                ></select
            ></label
        >
        <label
            >Skin <select bind:value={style}
                ><option value={0}>Normal</option><option value={9}>Zombie</option
                ><option value={16}>Hearts</option><option value={34}>Decorative</option
                ></select
            ></label
        >
    </div>
    <div
        class="relative min-h-0 w-full flex-1 overflow-hidden bg-black"
        bind:clientWidth={width}
        bind:clientHeight={height}
    >
        <div
            class="pointer-events-none absolute inset-0 overflow-hidden"
            style:--chat-font-scale={1}
            style:--chat-bubble-max-h="108px"
        >
            <div
                class="absolute top-1/4 w-full border-t border-dashed border-white/30"
            ></div>
            {#each entries as entry (entry.id)}<ChatBubble
                    {entry}
                    onattach={attach}
                    ondetach={detach}
                />{/each}
        </div>
        {#each ['Alice', 'Bob', 'Cara'] as name, index}
            <div
                class="absolute top-[380px] rounded bg-white/80 px-2 py-1 text-black"
                style:left="{[200, 420, 800][index] + pan + walked}px"
            >
                {name}
            </div>
        {/each}
        <ToolbarView>{#snippet chat()}<ChatInput />{/snippet}</ToolbarView>
    </div>
</div>
