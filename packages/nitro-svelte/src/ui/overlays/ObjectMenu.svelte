<script lang="ts">
    import type { Snippet } from 'svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import type { ObjectMenuItem, ObjectMenuLayout } from './objectMenu';
    const {
        title,
        layout,
        items,
        onaction,
        content,
        titleContent,
    }: {
        title: string;
        layout: ObjectMenuLayout;
        items: readonly ObjectMenuItem[];
        onaction: (id: string) => void;
        content?: Snippet;
        titleContent?: Snippet;
    } = $props();
    let minimized = $state(false);
    let hovered = $state<string | undefined>(undefined);
</script>

<section
    class="object-menu relative isolate text-[11px] text-white select-none"
    aria-label={`${title} actions`}
    style:width="{minimized ? 45 : layout.width}px"
    style:padding="{layout.margins.top}px {layout.margins.right}px {layout.margins
        .bottom}px {layout.margins.left}px"
>
    <div class="pointer-events-none absolute inset-[6px] -z-10">
        <NineSlice
            image="var(--bubble-0-default-src)"
            slice="5 5 6 5 fill"
            width="5px 5px 6px 5px"
            tint="#6e6b67"
        />
    </div>
    <div
        class="object-menu-pointer pointer-events-none absolute bottom-0 isolate z-0 h-[9px] w-[13px]"
        style:left="round(down, calc(var(--object-menu-pointer, 50%) - 6.5px), 1px)"
    >
        <NineSlice
            image="var(--object-menu-pointer-image, var(--bubblepointerdown-src))"
            slice="0 fill"
            width="0"
            tint="#6e6b67"
        />
    </div>
    {#if minimized}
        <button
            type="button"
            class="group flex h-[27px] w-full items-center justify-center"
            aria-label="Expand object menu"
            onclick={() => (minimized = false)}
        >
            <span class="object-menu-expand" aria-hidden="true"></span>
        </button>
    {:else}
        <div class="relative" style:height="{layout.buttons.y}px">
            <div
                class="absolute w-full truncate text-center leading-[16px] font-bold"
                style:top="{layout.header.y}px"
                {title}
            >
                {title}
                {@render titleContent?.()}
            </div>
            <div
                class="absolute bottom-0 h-px bg-black"
                style:left="{layout.buttons.x}px"
                style:width="{layout.buttons.width}px"
            ></div>
        </div>
        <div
            class="flex flex-col"
            style:margin-left="{layout.buttons.x}px"
            style:width="{layout.buttons.width}px"
            style:gap="{layout.spacing}px"
        >
            {@render content?.()}
            {#each items as entry (entry.id)}
                <div
                    class="relative shrink-0 overflow-hidden"
                    style:margin-left="{layout.row.x}px"
                    style:width="{layout.row.width}px"
                    style:height="{layout.row.height}px"
                >
                    <Button
                        type="button"
                        family="buttonThick"
                        variant={3}
                        disabled={!entry.enabled}
                        class="absolute p-0 text-[11px] text-white disabled:text-[#585553]"
                        style="left:{layout.button.x}px;top:{layout.button
                            .y}px;width:{layout.button.width}px;height:{layout.button
                            .height}px"
                        tint={hovered === entry.id && entry.enabled
                            ? entry.tone === 'moderation'
                                ? '#993300'
                                : '#48a4cd'
                            : '#2d2a27'}
                        onpointerenter={() => (hovered = entry.id)}
                        onpointerleave={() => (hovered = undefined)}
                        onfocus={() => (hovered = entry.id)}
                        onblur={() => (hovered = undefined)}
                        onclick={() => onaction(entry.id)}
                    >
                        <span
                            class="absolute text-center leading-[16px] whitespace-nowrap"
                            style:left="{layout.label.x}px"
                            style:top="{layout.label.y}px"
                            style:text-decoration={entry.appearance === 'link'
                                ? 'underline'
                                : undefined}
                            style:color={entry.appearance === 'link' &&
                            entry.tone === 'moderation'
                                ? hovered === entry.id
                                    ? '#ffaf6f'
                                    : '#ff8133'
                                : undefined}
                            style:width="{layout.label.width}px">{entry.label}</span
                        >
                        {#if entry.arrow}
                            <span
                                class="pointer-events-none absolute bg-white"
                                aria-hidden="true"
                                style:left="{entry.arrow.x}px"
                                style:top="{entry.arrow.y}px"
                                style:width="{entry.arrow.width}px"
                                style:height="{entry.arrow.height}px"
                                style:mask="url('/assets/images/layouts/avatar_menu_icon_{entry
                                    .arrow.style}.png') center no-repeat"
                            ></span>
                        {/if}
                    </Button>
                </div>
            {/each}
        </div>
        <button
            type="button"
            class="group relative block"
            style:margin-left="{layout.minimize.x}px"
            style:width="{layout.minimize.width}px"
            style:height="{layout.minimize.height}px"
            aria-label="Minimize object menu"
            onclick={() => (minimized = true)}
        >
            <span
                class="object-menu-minimize absolute"
                style:left="{layout.minimizeIcon.x}px"
                style:top="{layout.minimizeIcon.y}px"
                aria-hidden="true"
            ></span>
        </button>
    {/if}
</section>

<style>
    :global([data-object-menu-pointer-direction='up']) .object-menu-pointer {
        top: 0;
        bottom: auto;
        --object-menu-pointer-image: var(--bubblepointerup-src);
    }
    .object-menu-expand,
    .object-menu-minimize {
        display: block;
        width: 10px;
        height: 5px;
        background: white;
        mask: url('/assets/images/layouts/avatar_menu_icon_7.png') center / contain
            no-repeat;
    }
    .object-menu-expand {
        mask-image: url('/assets/images/layouts/avatar_menu_icon_6.png');
    }
    button:hover > .object-menu-expand,
    button:hover > .object-menu-minimize,
    button:focus-visible > .object-menu-expand,
    button:focus-visible > .object-menu-minimize {
        background: #48a4cd;
    }
</style>
