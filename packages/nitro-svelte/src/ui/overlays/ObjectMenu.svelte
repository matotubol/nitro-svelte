<script lang="ts">
    import type { Snippet } from 'svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { regionStyle, type LayoutRegion } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Button from '#base/ui/controls/Button.svelte';
    import Bubble from '#base/ui/surfaces/Bubble.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import FlashTooltip from './FlashTooltip.svelte';
    import AtlasIcon from '#base/ui/surfaces/AtlasIcon.svelte';
    import type { ObjectMenuItem, ObjectMenuLayout } from './objectMenu';
    const {
        title,
        layout,
        mini,
        pointer,
        icons,
        items,
        onaction,
        content,
        titleContent,
        ontitle,
        profileHint,
        blocked = false,
        minimized,
        ontoggle,
    }: {
        title: string;
        layout: ObjectMenuLayout;
        mini: {
            width: number;
            height: number;
            margin: number;
            region: LayoutRegion;
            icon: LayoutRegion & { style: number };
        };
        pointer: LayoutRegion;
        icons: Readonly<Record<number, LayoutRegion>>;
        items: readonly ObjectMenuItem[];
        onaction: (id: string) => void;
        content?: Snippet;
        titleContent?: Snippet;
        ontitle?: () => void;
        profileHint: string;
        blocked?: boolean;
        minimized: boolean;
        ontoggle: () => void;
    } = $props();
    let hovered = $state<string>();
    const atlas = '/assets/images/layouts/habbo_icons_png.png';
    const box = (r: LayoutRegion) => regionStyle(layout, r);
    const footerGap = $derived(
        layout.minimize.y - layout.buttons.y - layout.buttons.height,
    );
    const bottom = $derived(
        layout.height - layout.margins.top - layout.minimize.y - layout.minimize.height,
    );
    const headerLabel = $derived(layoutLabelProps(layout.name));
    let nameWidth = $state(0);
    // The name's relative_horizontal_scale_center flag repositions the
    // auto-sized TextField when its caption changes. Wider fields start at zero.
    const nameX = $derived(
        Math.max(0, Math.floor(layout.header.width / 2) - Math.floor(nameWidth / 2)),
    );
</script>

<Bubble
    variant={0}
    tint={layout.color}
    {pointer}
    class="select-none"
    role="group"
    aria-label={title + ' actions'}
    style={'width:' +
        (minimized ? mini.width : layout.width) +
        'px;' +
        (minimized
            ? 'height:' + mini.height + 'px;'
            : 'padding:' +
              layout.margins.top +
              'px ' +
              layout.margins.right +
              'px ' +
              bottom +
              'px ' +
              layout.margins.left +
              'px;')}
>
    {#if minimized}
        <button
            type="button"
            class="absolute cursor-pointer"
            style={box({
                ...mini.region,
                x: mini.margin + mini.region.x,
                y: mini.margin + mini.region.y,
            })}
            aria-label="Expand object menu"
            onclick={ontoggle}
            onpointerenter={() => (hovered = 'toggle')}
            onpointerleave={() => (hovered = undefined)}
            onfocus={() => (hovered = 'toggle')}
            onblur={() => (hovered = undefined)}
        >
            <span style={box(mini.icon)}
                ><AtlasIcon
                    image={atlas}
                    sprite={icons[mini.icon.style]}
                    tint={hovered === 'toggle' ? '#48a4cd' : '#ffffff'}
                /></span
            >
        </button>
    {:else}
        <div class="relative" style:height={layout.buttons.y + 'px'}>
            <div style={box(layout.header)} class="flex">
                <FlashTooltip text={profileHint} delay={100}>
                    <button
                        type="button"
                        style:width={layout.header.width + 'px'}
                        style:height={layout.header.height + 'px'}
                        onclick={ontitle}
                        class="relative cursor-pointer overflow-hidden text-left"
                        aria-label={title}
                        onpointerenter={() => (hovered = 'name')}
                        onpointerleave={() => (hovered = undefined)}
                        onfocus={() => (hovered = 'name')}
                        onblur={() => (hovered = undefined)}
                    >
                        <span
                            class="absolute flex w-max"
                            bind:clientWidth={nameWidth}
                            style:left={nameX + 'px'}
                            style:top={layout.name.y + 'px'}
                            ><FlashLabel
                                {...headerLabel}
                                inline
                                autoSizeField
                                topAligned
                                text={title}
                                fontFace={blocked
                                    ? 'ubuntu-bold-italic'
                                    : headerLabel.fontFace}
                                color={hovered === 'name'
                                    ? 0x91c2ff
                                    : layout.name.text?.color}
                                onloadfont={loadFlashFont}
                            /></span
                        >
                        {#if layout.relationship && titleContent}<span
                                style={box(layout.relationship)}
                                >{@render titleContent()}</span
                            >{/if}
                    </button>
                </FlashTooltip>
            </div>
            <div
                style={box(layout.divider)}
                style:background-color={layout.divider.color}
            ></div>
        </div>
        <div
            class="flex flex-col"
            style:margin-left={layout.buttons.x + 'px'}
            style:width={layout.buttons.width + 'px'}
            style:gap={layout.spacing + 'px'}
        >
            {@render content?.()}
            {#each items as item (item.id)}
                <div
                    class="relative shrink-0 overflow-hidden"
                    style:margin-left={item.row.x + 'px'}
                    style:width={item.row.width + 'px'}
                    style:height={item.row.height + 'px'}
                >
                    <Button
                        family="containerButton"
                        variant={item.button.style}
                        aria-label={item.label}
                        disabled={!item.enabled && !item.clubOffer}
                        class="p-0"
                        style={box(item.button)}
                        tint={hovered === item.id
                            ? item.moderate
                                ? '#993300'
                                : '#48a4cd'
                            : item.button.color}
                        onpointerenter={() => (hovered = item.id)}
                        onpointerleave={() => (hovered = undefined)}
                        onfocus={() => (hovered = item.id)}
                        onblur={() => (hovered = undefined)}
                        onclick={() => onaction(item.id)}
                    >
                        <span class="flex justify-center" style={box(item.field)}>
                            <span class="relative flex w-max shrink-0">
                                <FlashLabel
                                    inline
                                    autoSizeField
                                    {...layoutLabelProps(item.field)}
                                    text={item.label}
                                    color={item.enabled ? 0xffffff : 0x585553}
                                    onloadfont={loadFlashFont}
                                />
                                {#if item.arrow && item.clubOffer}
                                    <span
                                        class="arrow"
                                        class:left-arrow={item.arrow.direction ===
                                            'arrow_left'}
                                        style:top={item.arrow.y - item.field.y + 'px'}
                                        ><AtlasIcon
                                            sprite={icons[item.arrow.style]}
                                            image={atlas}
                                            tint="#d4d1cd"
                                        /></span
                                    >
                                {/if}
                            </span>
                        </span>
                        {#if item.vip && item.clubOffer}<span style={box(item.vip)}
                                ><AtlasIcon
                                    sprite={icons[item.vip.style]}
                                    image={atlas}
                                /></span
                            >{/if}
                        {#if item.image}<span style={box(item.image)}
                                ><img
                                    class="pixel-art"
                                    src={'/assets/images/layouts/' +
                                        item.image.asset +
                                        '.png'}
                                    alt=""
                                /></span
                            >{/if}
                    </Button>
                </div>
            {/each}
        </div>
        <button
            type="button"
            class="relative block cursor-pointer"
            style:margin-left={layout.minimize.x + 'px'}
            style:margin-top={footerGap + 'px'}
            style:width={layout.minimize.width + 'px'}
            style:height={layout.minimize.height + 'px'}
            aria-label="Minimize object menu"
            onpointerenter={() => (hovered = 'toggle')}
            onpointerleave={() => (hovered = undefined)}
            onfocus={() => (hovered = 'toggle')}
            onblur={() => (hovered = undefined)}
            onclick={ontoggle}
        >
            <span style={box(layout.minimizeIcon)}
                ><AtlasIcon
                    sprite={icons[layout.minimizeIcon.style]}
                    image={atlas}
                    tint={hovered === 'toggle' ? '#48a4cd' : '#ffffff'}
                /></span
            >
        </button>
    {/if}
</Bubble>

<style>
    .arrow {
        position: absolute;
        left: calc(100% + 6px);
    }
    .arrow.left-arrow {
        left: auto;
        right: calc(100% + 6px);
    }
</style>
